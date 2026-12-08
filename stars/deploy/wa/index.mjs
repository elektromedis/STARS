/**
 * Layanan WhatsApp STARS (WA Web lewat Baileys, tanpa gateway berbayar).
 * TIDAK RESMI: melanggar ketentuan WhatsApp, nomor pengirim bisa diblokir. Pakai nomor khusus RS, bukan nomor pribadi.
 *
 * Meniru gateway yang sudah didukung STARS (src/lib/notif-kirim.ts):
 *   POST /send    header Authorization: <WA_GATEWAY_TOKEN>, form {target, message}  -> masuk antrean
 *   GET  /status  -> {terhubung, nomor, qr, antrean, terkirimHari, batasHari}
 *   POST /keluar  -> putuskan tautan perangkat (lalu QR baru muncul)
 * Hanya dapat dijangkau dari jaringan Docker (tidak ada port yang dibuka ke luar).
 * Pengiriman diberi jeda acak 4-9 detik dan batas harian (WA_MAKS_HARI) agar tidak terlihat seperti spam.
 */
import http from "node:http";
import { rm } from "node:fs/promises";
import { timingSafeEqual } from "node:crypto";
import makeWASocket, { Browsers, DisconnectReason, fetchLatestBaileysVersion, useMultiFileAuthState } from "@whiskeysockets/baileys";
import pino from "pino";

const TOKEN = process.env.WA_GATEWAY_TOKEN ?? "";
const PORT = Number(process.env.WA_PORT ?? 3002);
const MAKS_HARI = Number(process.env.WA_MAKS_HARI ?? 150);
const AUTH = `${process.env.WA_DATA ?? "/data"}/auth`;
const log = pino({ level: process.env.WA_LOG ?? "warn" });
if (TOKEN.length < 16) { console.error("[wa] WA_GATEWAY_TOKEN wajib diisi (min. 16 karakter)"); process.exit(1); }

let sock = null, terhubung = false, qr = null, nomor = null, mulaiUlang = null;
const antrean = [];
let hariIni = "", terkirimHari = 0;
const tglWib = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

async function sambung() {
  clearTimeout(mulaiUlang);
  const { state, saveCreds } = await useMultiFileAuthState(AUTH);
  let version;
  try { ({ version } = await fetchLatestBaileysVersion()); } catch { /* pakai versi bawaan pustaka */ }
  sock = makeWASocket({ ...(version ? { version } : {}), auth: state, logger: log, browser: Browsers.ubuntu("STARS RSUD Cipayung"), markOnlineOnConnect: false, syncFullHistory: false });
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", async (u) => {
    if (u.qr) { qr = u.qr; terhubung = false; }
    if (u.connection === "open") { terhubung = true; qr = null; nomor = (sock.user?.id ?? "").split(":")[0].split("@")[0] || null; console.log("[wa] terhubung"); }
    if (u.connection === "close") {
      terhubung = false;
      const kode = u.lastDisconnect?.error?.output?.statusCode;
      console.log("[wa] terputus, kode", kode);
      if (kode === DisconnectReason.loggedOut || kode === DisconnectReason.forbidden) { nomor = null; await rm(AUTH, { recursive: true, force: true }); }
      mulaiUlang = setTimeout(() => sambung().catch((e) => console.error("[wa]", e.message)), kode === DisconnectReason.restartRequired ? 500 : 5000);
    }
  });
}

/** 08xx / +62 / 62 -> 62xxxxxxxx; null bila tidak sah. */
function normal(t) {
  let d = String(t ?? "").replace(/[^\d]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  else if (d.startsWith("8")) d = `62${d}`;
  return /^\d{10,15}$/.test(d) ? d : null;
}

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const terdaftar = new Map();
async function prosesAntrean() {
  for (;;) {
    if (!antrean.length || !terhubung) { await tidur(2000); continue; }
    if (hariIni !== tglWib()) { hariIni = tglWib(); terkirimHari = 0; }
    if (terkirimHari >= MAKS_HARI) { await tidur(60_000); continue; }
    const { target, message } = antrean.shift();
    try {
      if (!terdaftar.has(target)) terdaftar.set(target, (await sock.onWhatsApp(target))?.[0]?.jid ?? null);
      const jid = terdaftar.get(target);
      if (!jid) { console.log("[wa] nomor tidak memakai WhatsApp:", target.slice(0, 5) + "…"); continue; }
      await sock.sendPresenceUpdate("composing", jid).catch(() => {});
      await tidur(1500 + Math.random() * 1500);
      await sock.sendMessage(jid, { text: message });
      terkirimHari++;
    } catch (e) { console.error("[wa] gagal kirim:", e.message); }
    await tidur(4000 + Math.random() * 5000);
  }
}

const sah = (req) => {
  const a = Buffer.from(String(req.headers.authorization ?? "")), b = Buffer.from(TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
};
const baca = (req) => new Promise((ok, gagal) => {
  let s = ""; req.on("data", (c) => { s += c; if (s.length > 20_000) { gagal(new Error("terlalu besar")); req.destroy(); } }); req.on("end", () => ok(s)); req.on("error", gagal);
});
const jawab = (res, kode, isi) => { res.writeHead(kode, { "Content-Type": "application/json" }); res.end(JSON.stringify(isi)); };

http.createServer(async (req, res) => {
  try {
    if (!sah(req)) return jawab(res, 401, { status: false, reason: "token salah" });
    const url = new URL(req.url, "http://wa");
    if (req.method === "GET" && url.pathname === "/status") return jawab(res, 200, { terhubung, nomor, qr, antrean: antrean.length, terkirimHari, batasHari: MAKS_HARI });
    if (req.method === "POST" && url.pathname === "/keluar") {
      await sock?.logout().catch(() => {}); await rm(AUTH, { recursive: true, force: true }); terhubung = false; nomor = null;
      setTimeout(() => sambung().catch((e) => console.error("[wa]", e.message)), 1000);
      return jawab(res, 200, { status: true });
    }
    if (req.method === "POST" && url.pathname === "/send") {
      const f = new URLSearchParams(await baca(req));
      const target = normal(f.get("target")), message = (f.get("message") ?? "").slice(0, 4000);
      if (!target || !message.trim()) return jawab(res, 400, { status: false, reason: "target/pesan tidak sah" });
      if (!terhubung) return jawab(res, 503, { status: false, reason: "WA belum terhubung" });
      if (antrean.length >= 500) return jawab(res, 429, { status: false, reason: "antrean penuh" });
      antrean.push({ target, message });
      return jawab(res, 200, { status: true, antrean: antrean.length });
    }
    jawab(res, 404, { status: false });
  } catch (e) { jawab(res, 500, { status: false, reason: e.message }); }
}).listen(PORT, () => console.log(`[wa] siap di port ${PORT}`));

sambung().catch((e) => console.error("[wa] gagal mulai:", e.message));
prosesAntrean();
