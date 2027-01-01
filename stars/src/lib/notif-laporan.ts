/**
 * Pemberitahuan SEKETIKA laporan kerusakan baru ke teknisi elektromedis & kepala instalasi (email + WhatsApp).
 * Naskah F06: "Pemberitahuan laporan baru (teknisi, melalui aplikasi, email, dan WhatsApp)".
 *  - Darurat & Mendesak (Tinggi): dikirim 24 jam. Prioritas lain: pukul 07.00–20.00 WIB; di luar itu menunggu jam 07.00.
 *  - Tiap laporan dikirim sekali (kolom PermintaanKerja.dikabariPada). Yang gagal/tertunda dicoba lagi oleh putaran berkala.
 */
import { namaPelapor } from "./pelapor";
import { prisma } from "./prisma";
import { emailSiap, kirimEmail } from "./email";
import { bacaPref, kirimWa, waSiap } from "./notif-kirim";
import { bolehIngatkan } from "./notif-kerja";
import { alamatEmasPublik, normalAlamat } from "./alamat";
import { namaRole, roleBawaan } from "./role-daftar";
import { PRIORITAS_WHO } from "./imms-hitung";

/** Peran bawaan yang menangani laporan. Peran tambahan (mis. "Teknisi") bertingkat Operator ikut menerima. */
const PERAN_PENERIMA = new Set(["Elektromedis", "Engineer", "Kepala Instalasi", "Administrator", "Super Administrator"]);
export function penerimaLaporan(u: { peran: string; role: string | null }): boolean {
  if (u.peran === "Viewer") return false;
  const role = u.role ?? roleBawaan(u.peran);
  return PERAN_PENERIMA.has(role) || !namaRole.has(role);
}
export const kirim24Jam = (prioritas: string) => prioritas === "Darurat" || prioritas === "Tinggi";
export const bolehKirimLaporan = (prioritas: string, kini: Date) => kirim24Jam(prioritas) || bolehIngatkan(kini);

export type IsiLaporan = { nomor: string; namaAlat: string; kode?: string | null; unit?: string | null; lokasi?: string | null; pelapor: string; peranPelapor?: string | null; pendamping?: string | null; keluhan: string; prioritas: string; createdAt: Date };
export function susunLaporan(l: IsiLaporan, dasar: string) {
  const p = PRIORITAS_WHO[l.prioritas]?.label ?? l.prioritas;
  const alat = `${l.namaAlat}${l.kode ? ` (${l.kode})` : ""}`;
  const isi = [
    ["Alat", alat], ["Lokasi", [l.unit, l.lokasi].filter(Boolean).join(" · ") || "—"], ["Prioritas", p], ["Keluhan", l.keluhan.replace(/\s+/g, " ").slice(0, 300)],
    ["Pelapor", namaPelapor(l)], ["Masuk", `${l.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" })} WIB`],
  ] as [string, string][];
  return { judul: `Laporan kerusakan baru ${l.nomor}: ${l.namaAlat}`.slice(0, 150), isi, tautan: dasar ? `${dasar}/keluhan/${encodeURIComponent(l.nomor)}` : "" };
}

const aman = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Kirim satu laporan bila belum pernah dikirim. true = terkirim ke sedikitnya satu penerima. */
export async function kabariLaporan(id: number, kini = new Date()): Promise<boolean> {
  if (!emailSiap() && !waSiap()) return false;
  const l = await prisma.permintaanKerja.findUnique({ where: { id }, include: { alat: { select: { kode: true, unitKerja: { select: { nama: true } } } }, unitKerja: { select: { nama: true } } } });
  if (!l || l.dikabariPada || !bolehKirimLaporan(l.prioritas, kini)) return false;
  // Tandai dulu (hanya satu proses yang berhasil) agar pengiriman langsung dan putaran berkala tidak mengirim ganda.
  if ((await prisma.permintaanKerja.updateMany({ where: { id, dikabariPada: null }, data: { dikabariPada: kini } })).count !== 1) return false;
  let terkirim = 0;
  try {
    const emas = alamatEmasPublik(), umum = normalAlamat(process.env.STARS_URL_PUBLIK) ?? normalAlamat(process.env.AUTH_URL);
    const m = susunLaporan({ ...l, kode: l.alat?.kode, unit: l.unitKerja?.nama ?? l.alat?.unitKerja.nama }, emas ? `${emas}/imms` : umum ? `${umum}/imms` : "");
    const orang = (await prisma.pengguna.findMany({ where: { aktif: true, menunggu: false }, select: { id: true, nama: true, email: true, peran: true, role: true } })).filter(penerimaLaporan);
    const teks = `${m.isi.map(([k, v]) => `${k}: ${v}`).join("\n")}${m.tautan ? `\n\nBuka: ${m.tautan}` : ""}`;
    const kirim: Promise<unknown>[] = [];
    // Preferensi dibaca dulu: jeda await di antara pengiriman membuat kegagalan pertama tidak tertangkap.
    const prefs = await Promise.all(orang.map((u) => bacaPref(u.id)));
    for (const [i, u] of orang.entries()) {
      const pref = prefs[i];
      if (pref.email && emailSiap()) {
        const html = `<p>Halo ${aman(u.nama)}, ada laporan kerusakan baru.</p><table style="font-size:14px">${m.isi.map(([k, v]) => `<tr><td style="color:#64748b;padding-right:12px;vertical-align:top">${k}</td><td><b>${aman(v)}</b></td></tr>`).join("")}</table>${m.tautan ? `<p><a href="${m.tautan}">Buka laporan</a></p>` : ""}<p style="color:#64748b;font-size:12px">EMAS · RSUD Cipayung</p>`;
        kirim.push(kirimEmail(u.email, m.judul.replace(/[\r\n]+/g, " "), `Halo ${u.nama}, ada laporan kerusakan baru.\n\n${teks}\n\nEMAS · RSUD Cipayung. Atur notifikasi di menu Akun Saya.`, html));
      }
      if (pref.wa && waSiap()) kirim.push(kirimWa(pref.wa, `*${m.judul}*\n\n${teks}`));
    }
    for (const h of await Promise.allSettled(kirim)) if (h.status === "fulfilled") terkirim++; else console.error("[notif-laporan]", (h.reason as Error).message);
  } catch (e) { console.error("[notif-laporan] gagal:", (e as Error).message); }
  if (!terkirim) await prisma.permintaanKerja.updateMany({ where: { id, dikabariPada: kini }, data: { dikabariPada: null } });
  return terkirim > 0;
}

/** Putaran berkala: laporan 3 hari terakhir yang belum terkabari dan belum ditangani (di luar jam kirim, atau tadi gagal). */
export async function kabariLaporanTertunda(kini = new Date()): Promise<number> {
  if (!emailSiap() && !waSiap()) return 0;
  const l = await prisma.permintaanKerja.findMany({ where: { dikabariPada: null, status: { in: ["Baru", "Ditinjau"] }, createdAt: { gte: new Date(kini.getTime() - 3 * 86_400_000) } }, orderBy: { createdAt: "asc" }, take: 50, select: { id: true } });
  let n = 0;
  for (const x of l) if (await kabariLaporan(x.id, kini)) n++;
  return n;
}

/** Dipanggil setelah laporan tersimpan: kirim di belakang layar tanpa menahan jawaban ke pelapor. */
export async function kabariSetelahSimpan(id: number) {
  const kerja = () => kabariLaporan(id).then(() => undefined, (e) => console.error("[notif-laporan] gagal:", (e as Error).message));
  try { const { after } = await import("next/server"); after(kerja); } catch { void kerja(); } // di luar permintaan web (skrip/uji)
}
