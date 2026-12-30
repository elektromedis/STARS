/**
 * Pembaca Google Sheets PRIVAT lewat akun layanan (service account), hanya baca.
 * Kredensial: env GOOGLE_SHEETS_SYNC_CREDENTIALS (isi JSON kunci, boleh base64). Bagikan sheet ke email akun layanan sebagai Pelihat.
 */
import { createHmac, createSign } from "node:crypto";

type Kredensial = { client_email: string; private_key: string };
export type AmbilNilai = (id: string, rentang: string) => Promise<string[][]>;

export function bacaKredensial(mentah = process.env.GOOGLE_SHEETS_SYNC_CREDENTIALS): Kredensial | null {
  const t = (mentah ?? "").trim();
  if (!t) return null;
  try {
    const k = JSON.parse(t.startsWith("{") ? t : Buffer.from(t, "base64").toString("utf8")) as Partial<Kredensial>;
    return k.client_email && k.private_key ? { client_email: k.client_email, private_key: k.private_key.replace(/\\n/g, "\n") } : null;
  } catch { return null; }
}

const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");

async function tokenAkses(): Promise<string> {
  const k = bacaKredensial();
  if (!k) throw new Error("Akun layanan Google belum diatur di server (GOOGLE_SHEETS_SYNC_CREDENTIALS).");
  const kini = Math.floor(Date.now() / 1000), url = "https://oauth2.googleapis.com/token";
  const isi = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: k.client_email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly", aud: url, iat: kini, exp: kini + 600 })}`;
  let ttd: string;
  try { ttd = createSign("RSA-SHA256").update(isi).sign(k.private_key, "base64url"); } catch { throw new Error("Kunci akun layanan Google tidak sah."); }
  const r = await fetch(url, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(20_000), body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${isi}.${ttd}` }) }).catch(() => null);
  if (!r) throw new Error("Google tidak dapat dihubungi. Coba lagi nanti.");
  const t = r.ok ? ((await r.json()) as { access_token?: string }).access_token : null;
  if (!t) throw new Error("Akun layanan Google ditolak. Periksa kuncinya.");
  return t;
}

/** Nilai asli sel, bukan tampilannya: sandi 12345678 berformat ribuan tetap "12345678", bukan "12,345,678". */
export const ambilNilai: AmbilNilai = async (id, rentang) => {
  const token = await tokenAkses();
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(rentang)}?valueRenderOption=UNFORMATTED_VALUE`, { cache: "no-store", signal: AbortSignal.timeout(30_000), headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  if (!r) throw new Error("Google tidak dapat dihubungi. Coba lagi nanti.");
  if (r.status === 403 || r.status === 404) throw new Error("Sheet tidak bisa dibuka. Bagikan ke email akun layanan sebagai Pelihat.");
  if (!r.ok) throw new Error(`Sheet gagal dibaca (kode ${r.status}). Periksa nama tab.`);
  const v = ((await r.json()) as { values?: unknown[][] }).values ?? [];
  return v.map((b) => b.map((x) => String(x ?? "").trim()));
};

/** true bila sheet terbuka tanpa masuk akun ("siapa saja yang memiliki link"). Bila tidak bisa dipastikan → galat, bukan dianggap aman. */
export async function terbukaUmum(id: string): Promise<boolean> {
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/export?format=csv`, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r) throw new Error("Izin berbagi sheet tidak dapat diperiksa. Sinkron dibatalkan.");
  if (r.status === 401 || r.status === 403 || r.status === 404) return false;
  if (r.status >= 300 && r.status < 400) {
    const ke = r.headers.get("location") ?? "";
    if (/^https:\/\/accounts\.google\.com\//.test(ke)) return false;
    if (/^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(ke)) return true;
  }
  if (r.ok) return true;
  throw new Error("Izin berbagi sheet tidak dapat dipastikan. Sinkron dibatalkan.");
}

/** Letak kolom dari baris judul pertama yang memuat semua kolom wajib. */
export function cariKolom<K extends string>(isi: string[][], kolom: Record<K, string>): { mulai: number; letak: Record<K, number> } {
  const rapi = (x: string) => x.trim().toLowerCase().replace(/\s+/g, " ");
  const kunci = Object.keys(kolom) as K[];
  for (let i = 0; i < Math.min(isi.length, 20); i++) {
    const kepala = isi[i].map(rapi);
    const letak = Object.fromEntries(kunci.map((k) => [k, kepala.indexOf(rapi(kolom[k]))])) as Record<K, number>;
    if (kunci.every((k) => letak[k] >= 0)) return { mulai: i + 1, letak };
  }
  throw new Error(`Baris judul tidak lengkap. Kolom yang wajib ada: ${kunci.map((k) => kolom[k]).join(", ")}.`);
}

/** Sidik rencana: penerapan ditolak bila sheet atau data berubah sejak pratinjau. HMAC agar isi rahasia tidak bisa ditebak dari sidiknya. */
export const sidik = (v: unknown) => {
  const rahasia = process.env.AUTH_SECRET;
  if (!rahasia) throw new Error("AUTH_SECRET belum diatur di server.");
  return createHmac("sha256", rahasia).update(JSON.stringify(v)).digest("hex");
};
