/**
 * Klien ASPAK (aspak.kemkes.go.id/aplikasi, Yii, sesi cookie PHPSESSID):
 *  - POST login: /site/index (form LoginForm[username]/[password], tanpa captcha/CSRF).
 *  - GET baca: /site/index, /site/logout, /mapdata/index, /mapdata/<idRs>, /mapdata/xload/<idRs>?tag=rincian,
 *    /nualatrs/index (pohon ruang), /nualatrs/index/<idKat> (unit ruang), /nualatrs/authoring/<idKat> (unit alat per ruang).
 *  - TULIS (tahap 2) hanya POST /nualatrs/add, dan hanya bila klien dibuat dengan tulis=true (ASPAK_TULIS_AKTIF=true)
 *    dan belum melewati batasTulis. Ubah/hapus/pindah alat (/nualatrs/update, delete, setroom, …) selalu ditolak.
 *    Path lain ditolak sebelum dikirim. Tujuan redirect juga diperiksa.
 *  - 1 permintaan bersamaan, jeda ±1 detik, timeout 120 detik.
 *  - Login ditolak → langsung berhenti (tidak diulang, supaya akun tidak terkunci).
 * Kredensial hanya dari env (ASPAK_BASE_URL, ASPAK_USERNAME, ASPAK_PASSWORD) dan tidak pernah dicatat.
 */
import { halamanLoginAspak, idRsDariUrl, loginDitolak } from "./parse";

export const USER_AGENT_ASPAK = "Mozilla/5.0 (STARS RSUD Cipayung; rekonsiliasi ASPAK)";
const POLA_GET: [RegExp, Set<string>][] = [
  [/^\/site\/index$/, new Set(["rid"])], [/^\/site\/logout$/, new Set()], [/^\/mapdata\/index$/, new Set()],
  [/^\/mapdata\/\d+$/, new Set()], [/^\/mapdata\/xload\/\d+$/, new Set(["tag"])],
  [/^\/nualatrs\/index$/, new Set(["0", "if"])], [/^\/nualatrs\/index\/\d+$/, new Set(["if", "idroom"])],
  [/^\/nualatrs\/authoring\/\d+$/, new Set(["ida", "ju", "if", "idroom"])],
];

export class AspakDilarang extends Error {}
/** Sakelar penulisan ASPAK (deploy/.env: ASPAK_TULIS_AKTIF=true). */
export const tulisAspakAktif = () => process.env.ASPAK_TULIS_AKTIF?.trim().toLowerCase() === "true";
/** Maksimal alat per batch kiriman (deploy/.env: ASPAK_BATCH_MAKS, bawaan 1, maks 50). */
export const batasBatchAspak = () => Math.min(50, Math.max(1, Math.floor(Number(process.env.ASPAK_BATCH_MAKS)) || 1));
export class AspakLoginGagal extends Error {}

/** Normalisasi ASPAK_BASE_URL: "https://aspak.kemkes.go.id/aplikasi/site/index" → "https://aspak.kemkes.go.id/aplikasi/". */
export function baseAspak(v?: string | null) {
  const u = new URL((v || "https://aspak.kemkes.go.id/aplikasi").trim());
  u.pathname = u.pathname.replace(/\/(site|mapdata|masterrs)(\/.*)?$/, "").replace(/\/+$/, "") + "/";
  u.search = ""; u.hash = "";
  if (u.protocol !== "https:") throw new Error("ASPAK_BASE_URL harus https.");
  return u;
}

export function cekIzinAspak(method: string, url: URL, base: URL, tulis = false) {
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) throw new AspakDilarang(`Alamat di luar ASPAK tidak diizinkan: ${url.origin}${url.pathname}`);
  const p = "/" + url.pathname.slice(base.pathname.length).replace(/\/+$/, "");
  const kunci = [...url.searchParams.keys()];
  const m = method.toUpperCase();
  if (m === "POST" && p === "/site/index" && kunci.every((k) => k === "rid")) return;
  if (tulis && m === "POST" && p === "/nualatrs/add" && kunci.every((k) => k === "if")) return;
  if (m === "GET") {
    const pola = POLA_GET.find(([r]) => r.test(p));
    if (pola && kunci.every((k) => pola[1].has(k)) && (p.startsWith("/mapdata/xload") ? url.searchParams.get("tag") === "rincian" : true)) return;
  }
  throw new AspakDilarang(`Permintaan ${m} ${p}${url.search} ke ASPAK tidak diizinkan${tulis ? "" : " (mode baca; penulisan ASPAK nonaktif)"}.`);
}

type Opsi = { baseUrl?: string; username: string; password: string; jedaMs?: number; timeoutMs?: number; fetchFn?: typeof fetch; log?: (s: string) => void; tulis?: boolean; batasTulis?: number };
export type JawabTambah = { ok: boolean; pesan: string; jumlah?: number | null };

export class AspakClient {
  readonly base: URL;
  private jar = new Map<string, string>();
  private terakhir = 0;
  private jumlahTulis = 0;
  private f: typeof fetch;
  idRs: string | null = null;

  constructor(private o: Opsi) { this.base = baseAspak(o.baseUrl); this.f = o.fetchFn ?? fetch; }

  static dariEnv(log?: (s: string) => void, tulis?: { batas: number }) {
    const username = process.env.ASPAK_USERNAME?.trim(), password = process.env.ASPAK_PASSWORD;
    if (!username || !password) throw new Error("Isi ASPAK_USERNAME dan ASPAK_PASSWORD di .env server.");
    if (tulis && !tulisAspakAktif()) throw new AspakDilarang("Penulisan ASPAK nonaktif (ASPAK_TULIS_AKTIF bukan true di .env server).");
    return new AspakClient({ baseUrl: process.env.ASPAK_BASE_URL, username, password, log, tulis: !!tulis, batasTulis: tulis?.batas ?? 0 });
  }

  private url(path: string, q?: Record<string, string>) {
    const u = new URL(path.replace(/^\//, ""), this.base);
    for (const [k, v] of Object.entries(q ?? {})) u.searchParams.set(k, v);
    return u;
  }
  private simpanCookie(h: Headers) {
    const d = typeof (h as Headers & { getSetCookie?: () => string[] }).getSetCookie === "function" ? (h as Headers & { getSetCookie: () => string[] }).getSetCookie() : (h.get("set-cookie") ?? "").split(/,(?=\s*[A-Za-z0-9_-]+=)/);
    for (const c of d) { const [nv] = c.split(";"); const i = nv.indexOf("="); if (i > 0) this.jar.set(nv.slice(0, i).trim(), nv.slice(i + 1).trim()); }
  }

  private async kirim(method: "GET" | "POST", url: URL, body?: URLSearchParams, ajax: boolean | URL = false) {
    cekIzinAspak(method, url, this.base, !!this.o.tulis);
    const tunggu = this.terakhir + (this.o.jedaMs ?? 1000) - Date.now();
    if (tunggu > 0) await new Promise((r) => setTimeout(r, tunggu));
    this.terakhir = Date.now();
    const headers: Record<string, string> = { "User-Agent": USER_AGENT_ASPAK, Accept: "text/html,*/*" };
    if (this.jar.size) headers.Cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
    if (body) headers["Content-Type"] = "application/x-www-form-urlencoded";
    if (ajax) { headers["X-Requested-With"] = "XMLHttpRequest"; headers.Referer = (ajax instanceof URL ? ajax : this.url(`mapdata/${this.idRs}`)).href; }
    const r = await this.f(url, { method, headers, body, redirect: "manual", signal: AbortSignal.timeout(this.o.timeoutMs ?? 120_000) });
    this.simpanCookie(r.headers);
    return r;
  }

  /** GET dengan redirect manual (maks. 5 lompatan, tiap tujuan diperiksa). */
  private async ambil(url: URL, ajax = false): Promise<{ teks: string; akhir: URL; status: number }> {
    let u = url;
    for (let i = 0; i < 6; i++) {
      const r = await this.kirim("GET", u, undefined, ajax);
      const lok = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && lok) {
        await r.arrayBuffer().catch(() => null);
        u = new URL(lok, u);
        // ASPAK kadang mengalihkan ke http:// host yang sama — naikkan kembali ke https (sesi/sandi tidak pernah lewat http).
        if (u.protocol === "http:" && u.hostname === this.base.hostname) u.protocol = "https:";
        continue;
      }
      return { teks: await r.text(), akhir: u, status: r.status };
    }
    throw new Error("Terlalu banyak redirect dari ASPAK.");
  }

  async login() {
    this.jar.clear();
    const awal = await this.ambil(this.url("site/index"));
    if (awal.status !== 200) throw new AspakLoginGagal(`Halaman login ASPAK menjawab ${awal.status}.`);
    const p = await this.kirim("POST", this.url("site/index", { rid: "p" }), new URLSearchParams({ "LoginForm[username]": this.o.username, "LoginForm[password]": this.o.password }));
    const isi = await p.text().catch(() => "");
    if (loginDitolak(isi)) throw new AspakLoginGagal("Login ASPAK ditolak (username/password salah). Perbaiki ASPAK_USERNAME/ASPAK_PASSWORD di .env server — STARS tidak mencoba ulang supaya akun tidak terkunci.");
    const d = await this.ambil(this.url("mapdata/index"));
    this.idRs = idRsDariUrl(d.akhir.pathname);
    if (halamanLoginAspak(d.teks) || !this.idRs) throw new AspakLoginGagal("Login ASPAK tidak berhasil (tetap diarahkan ke halaman login).");
    this.o.log?.(`login ASPAK berhasil (RS ${this.idRs})`);
  }

  /** HTML "Rincian Alat Kesehatan" (seluruh alat RS). */
  async rincianAlat() {
    if (!this.idRs) await this.login();
    const r = await this.ambil(this.url(`mapdata/xload/${this.idRs}`, { tag: "rincian" }), true);
    if (r.status !== 200 || halamanLoginAspak(r.teks)) throw new Error(`Rincian alat ASPAK tidak terbaca (HTTP ${r.status}).`);
    return r.teks;
  }

  private async halaman(path: string, q: Record<string, string>, ajax = false) {
    if (!this.idRs) await this.login();
    const r = await this.ambil(this.url(path, { ...q, if: this.idRs! }), ajax);
    if (r.status !== 200 || halamanLoginAspak(r.teks)) throw new Error(`Halaman ASPAK ${path} tidak terbaca (HTTP ${r.status}).`);
    return r.teks;
  }
  /** HTML pohon ruang Input Data › Alat. */
  pohonRuang() { return this.halaman("nualatrs/index", { 0: "/nualatrs/index" }); }
  /** HTML satu kategori ruang (berisi tab unit ruang/idroom). */
  halamanRuang(idKategori: number) { return this.halaman(`nualatrs/index/${idKategori}`, {}); }
  /** HTML unit-unit satu jenis alat di satu ruang. */
  authoring(idKategori: number, idAlat: number, idRuangan: number) { return this.halaman(`nualatrs/authoring/${idKategori}`, { ida: String(idAlat), ju: "1", idroom: String(idRuangan) }, true); }

  /** TULIS: tambah satu alat (POST /nualatrs/add). Hanya bila tulis=true dan batas belum terlampaui. */
  async tambahAlat(isian: URLSearchParams, idKategori: number): Promise<JawabTambah> {
    if (!this.o.tulis) throw new AspakDilarang("Penulisan ASPAK nonaktif.");
    if (this.jumlahTulis >= (this.o.batasTulis ?? 0)) throw new AspakDilarang(`Batas kiriman per batch (${this.o.batasTulis ?? 0}) tercapai.`);
    if (!this.idRs) await this.login();
    this.jumlahTulis++;
    const r = await this.kirim("POST", this.url("nualatrs/add", { if: this.idRs! }), isian, this.url(`nualatrs/index/${idKategori}`, { if: this.idRs! }));
    const t = await r.text().catch(() => "");
    if (r.status !== 200) return { ok: false, pesan: `HTTP ${r.status}` };
    try {
      const j = JSON.parse(t) as { status?: unknown; msg?: string; data?: { jumlah?: number } };
      return j.status ? { ok: true, pesan: "diterima ASPAK", jumlah: j.data?.jumlah ?? null } : { ok: false, pesan: String(j.msg || "ditolak ASPAK tanpa pesan").slice(0, 300) };
    } catch {
      return { ok: false, pesan: halamanLoginAspak(t) ? "sesi ASPAK habis (diarahkan ke login)" : `jawaban bukan JSON: ${t.replace(/\s+/g, " ").slice(0, 150)}` };
    }
  }

  async logout() {
    if (!this.idRs) return;
    await this.ambil(this.url("site/logout")).catch(() => null);
    this.idRs = null; this.jar.clear();
  }
}
