/**
 * ALLIES: penghubung model AI. Penyedia diganti lewat .env, kode lain tidak berubah.
 *   ALLIES_PENYEDIA = claude | gemini | ollama (kosong = pilih dari yang terisi)
 *
 * Penjaga data (di kode, bukan di petunjuk model):
 *  - Data asli hanya boleh ke penyedia luar bila ALLIES_DATA_ASLI=ya DAN layanannya berbayar.
 *  - Selain itu penyedia luar hanya melayani mode uji (data contoh). Tiap teks yang akan dikirim diperiksa dulu:
 *    kode/nomor seri alat asli, nama pegawai, nomor laporan, email, NIP, atau telepon membuat permintaan dibatalkan.
 */
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "./prisma";
import { saring } from "./saring";

export type Penyedia = "claude" | "gemini" | "ollama";
export type Fungsi = { nama: string; uraian: string; skema: { type: "object"; properties: Record<string, unknown>; required: string[]; additionalProperties: false } };
export type Lingkup = "asli" | "contoh";
export type Riwayat = { peran: "user" | "assistant"; teks: string }[];
type Tugas = { lingkup: Lingkup; sistem: string; konteks?: string; riwayat: Riwayat; pesan: string; fungsi: Fungsi[]; jalankan: (nama: string, input: Record<string, unknown>) => Promise<unknown> };

const env = (k: string) => (process.env[k] ?? "").trim();
const MAKS_PUTARAN = 6, MAKS_KELUAR = 8000;
export const urlOllama = () => env("ALLIES_LLM_URL").replace(/\/+$/, "");

export function penyedia(): Penyedia | null {
  const siap: Record<Penyedia, boolean> = { ollama: Boolean(urlOllama()), claude: Boolean(env("ANTHROPIC_API_KEY")), gemini: Boolean(env("GEMINI_API_KEY")) };
  const p = env("ALLIES_PENYEDIA").toLowerCase();
  if (p) return p in siap && siap[p as Penyedia] ? (p as Penyedia) : null;
  return (["ollama", "claude", "gemini"] as const).find((x) => siap[x]) ?? null;
}
/** Gemini dianggap layanan gratis kecuali dinyatakan berbayar: di layanan gratis isi percakapan dipakai Google dan bisa dibaca peninjau. */
export const layananGratis = (p: Penyedia) => p === "gemini" && env("GEMINI_TINGKAT").toLowerCase() !== "berbayar";
export function bolehDataAsli(p: Penyedia | null = penyedia()): boolean {
  return p === "ollama" || (p !== null && env("ALLIES_DATA_ASLI").toLowerCase() === "ya" && !layananGratis(p));
}
/** Mode uji (data contoh) tersedia bila penyedia luar sudah punya kunci. */
export const ujiTersedia = () => { const p = penyedia(); return p === "claude" || p === "gemini"; };
export function namaModel(p: Penyedia): string {
  const m = env("ALLIES_MODEL");
  if (p === "gemini") return m.startsWith("gemini-") ? m : "gemini-3.8-flash";
  if (p === "claude") return m.startsWith("claude-") ? m : "claude-opus-5-5";
  return m || "hermes3:3b";
}
export const labelOtak = (p: Penyedia | null = penyedia()) => (p === "ollama" ? "AI lokal Hermes · data tetap di server" : p === "gemini" ? "AI Gemini · data pribadi disaring" : p === "claude" ? "AI Claude · data pribadi disaring" : "Tanpa AI · mesin aturan");

// ------------------------------------------------------------------ biaya
/** USD per 1 juta token [masuk, keluar], harga 25 Des 2026. Model yang tidak dikenal dihitung mahal agar batas tetap aman. */
const HARGA: [string, number, number][] = [["claude-haiku-5", 0.1, 0.5], ["claude-sonnet-5", 2, 10], ["claude-opus-5", 5, 25], ["gemini-3.8-flash", 1.5, 7.5], ["gemini-3.5-flash-lite", 0.3, 2.5], ["gemini-3.1-flash-lite", 0.25, 1.5]];
export function hitungBiaya(p: Penyedia, model: string, masuk: number, keluar: number): number {
  if (p === "ollama" || layananGratis(p)) return 0;
  const [, m, k] = HARGA.find(([x]) => model.startsWith(x)) ?? ["", 10, 50];
  return (masuk * m + keluar * k) / 1e6;
}
export class BatasBiaya extends Error { constructor() { super("Batas biaya AI bulan ini tercapai"); this.name = "BatasBiaya"; } }
export const batasUsd = () => { const v = Number(env("ALLIES_BATAS_USD_BULAN") || 5); return Number.isFinite(v) && v >= 0 ? v : 5; };
export async function biayaBulanIni(kini = new Date()): Promise<number> {
  const w = new Date(kini.getTime() + 7 * 3_600_000), awal = new Date(Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), 1) - 7 * 3_600_000);
  return (await prisma.pemakaianAi.aggregate({ where: { waktu: { gte: awal } }, _sum: { biayaUsd: true } }))._sum.biayaUsd ?? 0;
}
async function catat(p: Penyedia, model: string, tokenMasuk: number, tokenKeluar: number) {
  await prisma.pemakaianAi.create({ data: { penyedia: p, model, tokenMasuk, tokenKeluar, biayaUsd: hitungBiaya(p, model, tokenMasuk, tokenKeluar) } }).catch(() => console.error("[allies] pemakaian AI gagal dicatat"));
}

// ------------------------------------------------------------------ penjaga data asli
export class DataAsliTerdeteksi extends Error { constructor(public sebab: string) { super(`Terdeteksi ${sebab}`); this.name = "DataAsliTerdeteksi"; } }
let sidik: { pada: number; kode: Set<string>; nama: string[] } | null = null;
const kata = (t: string) => ` ${t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
async function sidikAsli() {
  if (sidik && Date.now() - sidik.pada < 300_000) return sidik;
  const [alat, orang] = await Promise.all([prisma.alat.findMany({ select: { kode: true, nomorSeri: true, noInternal: true } }), prisma.pengguna.findMany({ select: { nama: true } })]);
  const kode = new Set(alat.flatMap((a) => [a.kode, a.nomorSeri, a.noInternal]).filter((x): x is string => Boolean(x && /\d/.test(x) && x.trim().length >= (/[a-z]/i.test(x) ? 4 : 6))).map((x) => kata(x)));
  const nama = [...new Set(orang.map((o) => kata(o.nama.split(",")[0])).filter((x) => x.trim().length >= 5))];
  return (sidik = { pada: Date.now(), kode, nama });
}
export const lupakanSidik = () => { sidik = null; };
/** Melempar DataAsliTerdeteksi bila teks memuat data asli. Dipanggil untuk SEMUA teks mode uji sebelum keluar server. */
export async function pastikanContoh(teks: string) {
  if (saring(teks) !== teks) throw new DataAsliTerdeteksi("email, nomor identitas, atau nomor telepon");
  if (/\b(WR|WO|PA|HPS|LK)-(WO-)?20\d{2}-\d{3,6}\b/i.test(teks)) throw new DataAsliTerdeteksi("nomor laporan atau perintah kerja asli");
  const s = await sidikAsli(), k = kata(teks);
  if (s.nama.some((n) => k.includes(n))) throw new DataAsliTerdeteksi("nama pegawai");
  for (const x of s.kode) if (k.includes(x)) throw new DataAsliTerdeteksi("kode atau nomor seri alat asli");
}

// ------------------------------------------------------------------ percakapan
/** Satu pertanyaan sampai jawaban akhir, termasuk pemanggilan fungsi. Hanya penyedia luar; Ollama memakai jalur di allies-ai.ts. */
export async function tanyaOtak(t: Tugas): Promise<string> {
  const p = penyedia();
  if (p !== "claude" && p !== "gemini") throw new Error("Penyedia AI belum diisi");
  if (t.lingkup === "asli" && !bolehDataAsli(p)) throw new Error("Data asli belum diizinkan keluar server");
  if ((await biayaBulanIni()) >= batasUsd() && !layananGratis(p)) throw new BatasBiaya();
  const bersih = async (x: string) => { if (t.lingkup === "contoh") { await pastikanContoh(x); return x; } return saring(x); };
  const siap = { ...t, sistem: await bersih(t.sistem), konteks: await bersih(t.konteks ?? ""), pesan: await bersih(t.pesan), riwayat: await Promise.all(t.riwayat.map(async (r) => ({ ...r, teks: await bersih(r.teks) }))) };
  const fungsi = async (nama: string, input: unknown): Promise<{ isi: string; galat: boolean }> => {
    let isi: string;
    try { isi = JSON.stringify(await t.jalankan(nama, (input ?? {}) as Record<string, unknown>)); } catch { return { isi: "Fungsi gagal dijalankan.", galat: true }; }
    return { isi: await bersih(isi), galat: false };
  };
  return p === "claude" ? lewatClaude(siap, fungsi) : lewatGemini(siap, fungsi);
}
type Pelaksana = (nama: string, input: unknown) => Promise<{ isi: string; galat: boolean }>;

async function lewatClaude(t: Tugas, fungsi: Pelaksana): Promise<string> {
  const model = namaModel("claude"), client = new Anthropic({ timeout: 60_000, maxRetries: 1 });
  const messages: Anthropic.Beta.BetaMessageParam[] = [...t.riwayat.map((m) => ({ role: m.peran, content: m.teks })), { role: "user", content: t.pesan }];
  // Haiku tidak punya model cadangan di sisi server.
  const cadangan = model.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01" as const], fallbacks: "default" as const };
  for (let i = 0; i < MAKS_PUTARAN; i++) {
    const res = await client.beta.messages.create({
      model, max_tokens: MAKS_KELUAR, ...cadangan, output_config: { effort: "medium" },
      tools: t.fungsi.map((f) => ({ name: f.nama, description: f.uraian, input_schema: f.skema, strict: true })) as Anthropic.Beta.BetaToolUnion[],
      system: [{ type: "text", text: t.sistem, cache_control: { type: "ephemeral" } }, ...(t.konteks ? [{ type: "text" as const, text: t.konteks }] : [])],
      messages,
    });
    const u = res.usage;
    await catat("claude", model, u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), u.output_tokens);
    if (res.stop_reason === "refusal") throw new Error("Permintaan ditolak model");
    if (res.stop_reason === "tool_use") {
      messages.push({ role: "assistant", content: res.content as Anthropic.Beta.BetaContentBlockParam[] });
      const hasil: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const b of res.content) if (b.type === "tool_use") { const h = await fungsi(b.name, b.input); hasil.push({ type: "tool_result", tool_use_id: b.id, content: h.isi, ...(h.galat ? { is_error: true } : {}) }); }
      messages.push({ role: "user", content: hasil });
      continue;
    }
    if (res.stop_reason === "max_tokens") throw new Error("Jawaban terpotong");
    const teks = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
    if (!teks) throw new Error("Jawaban kosong");
    return teks;
  }
  throw new Error("Batas langkah tercapai");
}

type BagianGemini = { text?: string; thought?: boolean; functionCall?: { id?: string; name: string; args?: unknown }; [k: string]: unknown };
type JawabGemini = { candidates?: { content?: { role?: string; parts?: BagianGemini[] }; finishReason?: string }[]; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } };
async function lewatGemini(t: Tugas, fungsi: Pelaksana): Promise<string> {
  const model = namaModel("gemini"), alamat = `${env("GEMINI_BASE_URL") || "https://generativelanguage.googleapis.com"}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const contents: unknown[] = [...t.riwayat.map((m) => ({ role: m.peran === "assistant" ? "model" : "user", parts: [{ text: m.teks }] })), { role: "user", parts: [{ text: t.pesan }] }];
  for (let i = 0; i < MAKS_PUTARAN; i++) {
    const r = await fetch(alamat, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env("GEMINI_API_KEY") }, signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({ systemInstruction: { parts: [{ text: [t.sistem, t.konteks].filter(Boolean).join("\n\n") }] }, contents, tools: [{ functionDeclarations: t.fungsi.map((f) => ({ name: f.nama, description: f.uraian, parametersJsonSchema: f.skema })) }], generationConfig: { maxOutputTokens: MAKS_KELUAR } }),
    });
    if (r.status === 429) throw new Error("Jatah Gemini habis");
    if (!r.ok) throw new Error(`Gemini menolak (${r.status})`);
    const j = (await r.json()) as JawabGemini, isi = j.candidates?.[0]?.content, bagian = isi?.parts ?? [];
    await catat("gemini", model, j.usageMetadata?.promptTokenCount ?? 0, (j.usageMetadata?.candidatesTokenCount ?? 0) + (j.usageMetadata?.thoughtsTokenCount ?? 0));
    const panggil = bagian.filter((b) => b.functionCall);
    if (panggil.length) {
      contents.push(isi); // dikembalikan utuh: Gemini mewajibkan thoughtSignature ikut kembali
      const parts: unknown[] = [];
      for (const b of panggil) { const c = b.functionCall!, h = await fungsi(c.name, c.args); parts.push({ functionResponse: { ...(c.id ? { id: c.id } : {}), name: c.name, response: h.galat ? { error: h.isi } : { hasil: JSON.parse(h.isi) } } }); }
      contents.push({ role: "user", parts });
      continue;
    }
    if (j.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new Error("Jawaban terpotong");
    const teks = bagian.filter((b) => b.text && !b.thought).map((b) => b.text).join("\n").trim();
    if (!teks) throw new Error("Jawaban kosong");
    return teks;
  }
  throw new Error("Batas langkah tercapai");
}
