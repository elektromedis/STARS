/**
 * CMS EMAS — isi tampilan yang bisa diubah Super Admin tanpa coding (halaman /imms/cms).
 * Disimpan sebagai satu JSON di tabel Pengaturan (kunci "emas-cms"); berkas media di UPLOAD_DIR/emas-cms.
 * Berkas ini aman dipakai di klien (tanpa akses basis data/disk). Bagian server: emas-cms-server.ts.
 *
 * Aturan umum: isian kosong = pakai teks bawaan aplikasi, jadi mengosongkan isian selalu mengembalikan bawaan.
 */

export type MenuCms = { label?: string; sembunyi?: boolean; urut?: number };
export type LangkahKisah = { kata: string; judul: string; teks: string };
export type LangkahLapor = { judul: string; rinci: string };
export type MediaCms = { id: string; berkas: string; jenis: "foto" | "video"; judul: string; keterangan: string; tampil: boolean; ukuran: number; diunggah: string };

export type EmasCms = {
  identitas: { nama: string; kepanjangan: string; tagline: string; instansi: string };
  beranda: {
    labelDosen: string; tombolUtama: string; bilahInfo: string;
    tampilKisah: boolean; tampilKartu: boolean; tampilIndikator: boolean; tampilPerbaikan: boolean;
    judulIndikator: string; judulPerbaikan: string;
    kartu: { alat: string; program: string; jadwal: string; keluhan: string };
  };
  kisah: LangkahKisah[];
  menu: Record<string, MenuCms>;
  grup: Record<string, string>;
  lapor: { judul: string; deskripsi: string; judulPanduan: string; langkah: LangkahLapor[] };
  tampilan: { aksen: string; logo: string };
  media: {
    aktif: boolean; publik: boolean; posisi: "atas" | "bawah-hero" | "bawah";
    judul: string; keterangan: string; otomatis: boolean; durasi: number; suara: boolean; item: MediaCms[];
  };
};

export const KUNCI_CMS = "emas-cms";
export const BATAS_FOTO = 10 * 1024 * 1024; // 10 MB
export const BATAS_VIDEO = 200 * 1024 * 1024; // 200 MB
export const MAKS_MEDIA = 40;
export const POLA_BERKAS_CMS = /^[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm)$/i;

export const CMS_BAWAAN: EmasCms = {
  identitas: { nama: "", kepanjangan: "", tagline: "", instansi: "" },
  beranda: {
    labelDosen: "", tombolUtama: "", bilahInfo: "",
    tampilKisah: true, tampilKartu: true, tampilIndikator: true, tampilPerbaikan: true,
    judulIndikator: "", judulPerbaikan: "",
    kartu: { alat: "", program: "", jadwal: "", keluhan: "" },
  },
  kisah: [{ kata: "", judul: "", teks: "" }, { kata: "", judul: "", teks: "" }, { kata: "", judul: "", teks: "" }],
  menu: {},
  grup: {},
  lapor: { judul: "", deskripsi: "", judulPanduan: "", langkah: [{ judul: "", rinci: "" }, { judul: "", rinci: "" }, { judul: "", rinci: "" }] },
  tampilan: { aksen: "", logo: "" },
  media: { aktif: true, publik: true, posisi: "bawah-hero", judul: "", keterangan: "", otomatis: true, durasi: 7, suara: false, item: [] },
};

/** Teks bawaan (ditampilkan sebagai contoh di formulir CMS dan dipakai bila isian kosong). */
export const TEKS_BAWAAN = {
  nama: "EMAS", kepanjangan: "Elektromedik: Manajemen Alat dan Servis", tagline: "KENALI. RAWAT. KENDALIKAN.", instansi: "RSUD Cipayung",
  labelDosen: "DASHBOARD DOSEN PEMBIMBING", tombolUtama: "Lapor kerusakan ›",
  judulIndikator: "Indikator kinerja bulan ini", judulPerbaikan: "Perbaikan berjalan",
  kartu: { alat: "Alat elektromedik aktif", program: "Masuk program (EM ≥ {ambang})", jadwal: "Jadwal ≤ 30 hari", keluhan: "Keluhan & perintah kerja" },
  kisah: [
    { kata: "KENALI", judul: "Setiap alat tercatat dan dinilai", teks: "{alat} alat elektromedik aktif terdata lengkap. {dinilai} sudah dinilai dengan nilai EM (fungsi, risiko, pemeliharaan); {program} masuk program pemeliharaan." },
    { kata: "RAWAT", judul: "Pemeliharaan terjadwal, bukan menunggu rusak", teks: "{jatuhTempo} jadwal pemeliharaan jatuh tempo dalam 30 hari{terlambatTeks}.{kepatuhanTeks}" },
    { kata: "KENDALIKAN", judul: "Keluhan cepat ditangani sampai tuntas", teks: "{keluhan} keluhan baru menunggu ditinjau dan {wo} perintah kerja sedang berjalan. Setiap langkah tercatat sampai berita acara ditandatangani." },
  ],
  lapor: {
    judul: "Lapor Kerusakan Alat",
    deskripsi: "Laporkan alat kesehatan atau sarana yang rusak/bermasalah. Tidak perlu akun — cukup isi formulir di bawah, atau scan QR pada alat.",
    judulPanduan: "Cara melapor dalam 3 langkah",
    langkah: [
      { judul: "Scan atau cari", rinci: "Arahkan kamera ke stiker QR pada alat.\nAtau ketik nama, merek, atau nomor seri lalu pilih dari daftar.\nPastikan unit kerja dan ruangan, mis. \"ICU, bed 3\"." },
      { judul: "Cerita masalah", rinci: "Tulis gejala dan sejak kapan terjadi.\nSebutkan dampaknya ke pelayanan pasien.\nLampirkan foto layar error atau video singkat bila ada." },
      { judul: "Nama dan kirim", rinci: "Tulis nama dan nomor WhatsApp agar teknisi bisa menghubungi.\nGoreskan tanda tangan bila mau.\nPeriksa ringkasan, lalu tekan Kirim laporan." },
    ],
  },
  media: { judul: "Galeri EMAS", keterangan: "" },
} as const;

/** Isian kosong → bawaan. */
export const atau = (v: string | undefined | null, bawaan: string) => (v && v.trim() ? v : bawaan);

/** Ganti {kunci} dalam teks dengan nilai; kunci tak dikenal dibiarkan. */
export function isiTempat(t: string, nilai: Record<string, string | number>) {
  return t.replace(/\{(\w+)\}/g, (m, k: string) => (k in nilai ? String(nilai[k]) : m));
}

/** Terapkan pengaturan menu CMS (ganti label, sembunyikan, urutkan) pada daftar menu bergrup. */
export function terapkanMenu<T extends { judul: string; item: { href: string; label: string }[] }>(grup: T[], menu?: Record<string, MenuCms>, judulGrup?: Record<string, string>): T[] {
  if (!menu && !judulGrup) return grup;
  return grup.map((g) => ({
    ...g,
    judul: atau(judulGrup?.[g.judul], g.judul),
    item: g.item
      .map((i, idx) => ({ i, idx, m: menu?.[i.href] }))
      .filter((x) => !x.m?.sembunyi)
      // Urutan 1, 2, 3 … dalam grup; menu tanpa angka tetap di posisi bawaannya. Bila sama, yang diberi angka didahulukan.
      .sort((a, b) => (a.m?.urut ?? a.idx + 1) - (b.m?.urut ?? b.idx + 1) || Number(b.m?.urut != null) - Number(a.m?.urut != null) || a.idx - b.idx)
      .map(({ i, m }) => ({ ...i, label: atau(m?.label, i.label) })),
  })).filter((g) => g.item.length);
}

/** Warna aksen #rrggbb → nilai CSS variabel (aksen + versi lembut). */
export function gayaAksen(aksen: string): Record<string, string> | undefined {
  if (!/^#[0-9a-f]{6}$/i.test(aksen)) return undefined;
  const r = parseInt(aksen.slice(1, 3), 16), g = parseInt(aksen.slice(3, 5), 16), b = parseInt(aksen.slice(5, 7), 16);
  return { "--aksen": aksen, "--aksen-lembut": `rgba(${r}, ${g}, ${b}, 0.16)` };
}

export const urlMedia = (berkas: string) => `/api/imms/cms/media/${berkas}`;

// ---------- Pembersih (dipakai server saat menyimpan; juga menjaga data lama tetap sah) ----------
const tk = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, n) : "");
const bo = (v: unknown, b: boolean) => (typeof v === "boolean" ? v : b);
const ob = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function bersihkanCms(masuk: unknown): EmasCms {
  const d = ob(masuk), B = CMS_BAWAAN;
  const id = ob(d.identitas), be = ob(d.beranda), ka = ob(be.kartu), la = ob(d.lapor), ta = ob(d.tampilan), me = ob(d.media);
  const menu: Record<string, MenuCms> = {};
  for (const [href, v] of Object.entries(ob(d.menu)).slice(0, 80)) {
    if (!/^\/imms(\/[a-z0-9-]+)*$/.test(href)) continue;
    const m = ob(v), urut = Number(m.urut);
    const isi: MenuCms = { label: tk(m.label, 40) || undefined, sembunyi: (m.sembunyi === true && href !== "/imms/cms") || undefined, urut: Number.isFinite(urut) && m.urut !== "" && m.urut != null ? Math.max(0, Math.min(99, Math.round(urut))) : undefined };
    if (isi.label || isi.sembunyi || isi.urut != null) menu[href] = isi;
  }
  const grup: Record<string, string> = {};
  for (const [k, v] of Object.entries(ob(d.grup)).slice(0, 20)) { const t = tk(v, 40); if (t && k.length <= 40) grup[k] = t; }
  const kisahMasuk = Array.isArray(d.kisah) ? d.kisah : [];
  const langkahMasuk = Array.isArray(la.langkah) ? la.langkah : [];
  const item: MediaCms[] = (Array.isArray(me.item) ? me.item : []).slice(0, MAKS_MEDIA).map((x) => ob(x)).filter((x) => typeof x.berkas === "string" && POLA_BERKAS_CMS.test(x.berkas)).map((x) => ({
    id: tk(x.id, 40) || String(x.berkas).split(".")[0], berkas: String(x.berkas), jenis: /\.(mp4|webm)$/i.test(String(x.berkas)) ? "video" : "foto",
    judul: tk(x.judul, 120), keterangan: tk(x.keterangan, 400), tampil: bo(x.tampil, true), ukuran: Math.max(0, Number(x.ukuran) || 0), diunggah: tk(x.diunggah, 40),
  }));
  const posisi = me.posisi === "atas" || me.posisi === "bawah" ? me.posisi : "bawah-hero";
  const logo = tk(ta.logo, 60);
  return {
    identitas: { nama: tk(id.nama, 24), kepanjangan: tk(id.kepanjangan, 100), tagline: tk(id.tagline, 60), instansi: tk(id.instansi, 80) },
    beranda: {
      labelDosen: tk(be.labelDosen, 60), tombolUtama: tk(be.tombolUtama, 40), bilahInfo: tk(be.bilahInfo, 300),
      tampilKisah: bo(be.tampilKisah, B.beranda.tampilKisah), tampilKartu: bo(be.tampilKartu, B.beranda.tampilKartu),
      tampilIndikator: bo(be.tampilIndikator, B.beranda.tampilIndikator), tampilPerbaikan: bo(be.tampilPerbaikan, B.beranda.tampilPerbaikan),
      judulIndikator: tk(be.judulIndikator, 80), judulPerbaikan: tk(be.judulPerbaikan, 80),
      kartu: { alat: tk(ka.alat, 60), program: tk(ka.program, 60), jadwal: tk(ka.jadwal, 60), keluhan: tk(ka.keluhan, 60) },
    },
    kisah: [0, 1, 2].map((i) => { const k = ob(kisahMasuk[i]); return { kata: tk(k.kata, 20), judul: tk(k.judul, 100), teks: tk(k.teks, 400) }; }),
    menu, grup,
    lapor: {
      judul: tk(la.judul, 80), deskripsi: tk(la.deskripsi, 300), judulPanduan: tk(la.judulPanduan, 80),
      langkah: [0, 1, 2].map((i) => { const l = ob(langkahMasuk[i]); return { judul: tk(l.judul, 40), rinci: tk(l.rinci, 500) }; }),
    },
    tampilan: { aksen: /^#[0-9a-f]{6}$/i.test(tk(ta.aksen, 7)) ? tk(ta.aksen, 7) : "", logo: POLA_BERKAS_CMS.test(logo) && !/\.(mp4|webm)$/i.test(logo) ? logo : "" },
    media: {
      aktif: bo(me.aktif, B.media.aktif), publik: bo(me.publik, B.media.publik), posisi,
      judul: tk(me.judul, 80), keterangan: tk(me.keterangan, 300), otomatis: bo(me.otomatis, B.media.otomatis),
      durasi: Math.max(3, Math.min(60, Math.round(Number(me.durasi) || B.media.durasi))), suara: bo(me.suara, B.media.suara), item,
    },
  };
}
