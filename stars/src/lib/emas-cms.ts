/**
 * CMS EMAS — isi tampilan yang bisa diubah Super Admin tanpa coding (halaman /imms/cms).
 * Disimpan sebagai satu JSON di tabel Pengaturan (kunci "emas-cms"); berkas media di UPLOAD_DIR/emas-cms.
 * Berkas ini aman dipakai di klien (tanpa akses basis data/disk). Bagian server: emas-cms-server.ts.
 *
 * Aturan umum: isian kosong = pakai teks bawaan aplikasi, jadi mengosongkan isian selalu mengembalikan bawaan.
 */

export type MenuCms = { label?: string; sembunyi?: boolean; urut?: number };
/** Teks per halaman: judul di bilah atas + petunjuk (kotak info di atas isi halaman). */
export type HalamanCms = { judul?: string; petunjuk?: string };
export type LangkahKisah = { kata: string; judul: string; teks: string };
export type LangkahLapor = { judul: string; rinci: string; media: string };
/** `aset` = berkas untuk logo/kartu Lapor (bukan isi galeri); selalu bisa dibuka tanpa login. */
export type MediaCms = { id: string; berkas: string; jenis: "foto" | "video"; judul: string; keterangan: string; tampil: boolean; ukuran: number; diunggah: string; aset?: boolean; halaman6?: boolean };

/** Pilihan animasi panggung Beranda (referensi gaya: Aceternity UI aurora/spotlight, Magic UI, Inspira UI partikel, hero 3D tilt). */
export const ANIMASI = [
  { kode: "bawaan", label: "Bawaan (kaca + logo hidup)" },
  { kode: "morph", label: "Morph: gumpalan warna berubah bentuk" },
  { kode: "hero", label: "Hero card 3D: miring mengikuti kursor + kilau" },
  { kode: "3d", label: "3D real-time: bola titik berputar (ikut kursor)" },
  { kode: "aurora", label: "Aurora: pita cahaya bergerak" },
  { kode: "spotlight", label: "Spotlight: sorot cahaya ikut kursor" },
  { kode: "partikel", label: "Partikel: jaringan titik terhubung" },
  { kode: "gradasi", label: "Gradasi mengalir pada judul" },
  { kode: "mati", label: "Tanpa animasi (paling ringan)" },
] as const;
export type KodeAnimasi = (typeof ANIMASI)[number]["kode"];

/**
 * Versi tampilan EMAS yang bisa dipilih di CMS Tampilan. Hanya kerangka, warna, dan Beranda yang berbeda;
 * data, menu, dan alur kerja sama persis, jadi berganti versi tidak mengubah data dan tidak perlu bangun ulang.
 */
export const VERSI_TAMPILAN = [
  { kode: "5.0.0", nama: "Jelajah", ket: "Gabungan 2.0.0 dan 4.0.0. Monitor 3D bisa diputar, nilai EM bisa dihitung sendiri, dengan menu besar dan angka lengkap." },
  { kode: "4.0.0", nama: "Etalase", ket: "Gaya situs produk. Menu besar bergambar, panel cari lebar, spanduk penuh, dan deret kartu yang digeser." },
  { kode: "3.0.0", nama: "Kaca cair", ket: "Gaya kaca tembus pandang seperti macOS 27. Menu mengambang, dock di bawah, kadar kaca bisa diatur tiap orang." },
  { kode: "2.0.0", nama: "Lapang", ket: "Gaya halaman lebar dengan menu turun. Monitor pasien 3D terurai saat digulir. Bawaan." },
  { kode: "1.0.0", nama: "Klasik", ket: "Tampilan sebelumnya. Logo 3D di kiri, dock di bawah." },
] as const;
export type VersiTampilan = (typeof VERSI_TAMPILAN)[number]["kode"];
export const VERSI_BAWAAN: VersiTampilan = "2.0.0";
/**
 * Maskot ALLIES yang bisa dipilih di CMS Tampilan: rupa ALLIES di logo EMAS, di panel obrolan, dan saat dipindah. Tampil setelah masuk akun.
 * Semuanya gambar buatan sendiri (allies/denyut.ts, allies/kunang.ts, allies/orb.ts, imms/atom.ts). Jangan menambah tokoh atau logo milik pihak lain.
 */
export const MASKOT = [
  { kode: "asli", nama: "Logo EMAS asli", ket: "Logo EMAS dengan palang medis, tanpa wajah. Intinya berdenyut dan orbitnya sesekali melaju." },
  { kode: "bulat", nama: "Logo EMAS bulat tanpa palang", ket: "Intinya bulatan pelangi yang suka menggelinding. Wajahnya muncul saat ditunjuk, bekerja, atau dipindah." },
  { kode: "denyut", nama: "Si Denyut", ket: "Pita cahaya berbentuk garis EKG dengan dua mata, selalu tampil utuh. Paling lincah." },
  { kode: "kunang", nama: "Kunang-kunang", ket: "Kunang-kunang elektromedis. Ekornya menyala seirama detak jantung, dan ia tidak betah diam." },
  { kode: "gilir", nama: "Bergantian", ket: "Logo asli dan bulatan pelangi bergantian, sesekali Si Denyut muncul utuh. Bawaan." },
  { kode: "orb", nama: "Si Orb", ket: "Bola kaca berwajah di dudukan berlayar EKG. Ia kenyal, suka melompat, dan auroranya ikut suasana." },
] as const;
export type Maskot = (typeof MASKOT)[number]["kode"];
export const MASKOT_BAWAAN: Maskot = "gilir";
/** Kuki "Lihat dulu": versi yang sedang dicoba di satu perangkat. */
export const KUKI_LIHAT_VERSI = "emas-lihat-versi";
/** Nomor lama (24 Des 2026) yang mungkin masih tersimpan di CMS atau kuki. */
const NOMOR_LAMA: Record<string, VersiTampilan> = { "1.1.0": "2.0.0", "1.1.1": "3.0.0" };
/** Kode versi yang dikenal (nomor lama ikut diterjemahkan); selain itu undefined. */
export const kenaliVersi = (v: unknown): VersiTampilan | undefined => VERSI_TAMPILAN.find((x) => x.kode === v)?.kode ?? (typeof v === "string" && Object.hasOwn(NOMOR_LAMA, v) ? NOMOR_LAMA[v] : undefined);
/** Versi 2.0.0 ke atas memakai kerangka dan Beranda baru. */
export const versiBaru = (v: VersiTampilan) => v !== "1.0.0";
/** 4.0.0 dan 5.0.0 memakai kepala, menu besar, tab halaman, dan warna yang sama (etalase.css). */
export const versiEtalase = (v: VersiTampilan) => v === "4.0.0" || v === "5.0.0";

export type EmasCms = {
  identitas: { nama: string; kepanjangan: string; tagline: string; instansi: string };
  beranda: {
    labelDosen: string; tombolUtama: string; bilahInfo: string; urutan: string[];
    tampilKisah: boolean; tampilKartu: boolean; tampilIndikator: boolean; tampilPerbaikan: boolean;
    judulIndikator: string; judulPerbaikan: string;
    kartu: { alat: string; program: string; jadwal: string; keluhan: string };
  };
  kisah: LangkahKisah[];
  menu: Record<string, MenuCms>;
  grup: Record<string, string>;
  halaman: Record<string, HalamanCms>;
  lapor: { judul: string; deskripsi: string; judulPanduan: string; langkah: LangkahLapor[] };
  tampilan: { versi: VersiTampilan; maskot: Maskot; aksen: string; logo: string; logoInstansi: string; animasi: KodeAnimasi };
  media: {
    aktif: boolean; publik: boolean; posisi: "atas" | "bawah-hero" | "bawah";
    tampilan: "galeri" | "scroll"; scrollLayar: number;
    judul: string; keterangan: string; otomatis: boolean; durasi: number; suara: boolean; item: MediaCms[];
  };
};

export const KUNCI_CMS = "emas-cms";

/** Sub menu CMS per modul EMAS: grup menu dan halaman yang diatur di sana (harus sama dengan MENU di shell.tsx). */
export const MODUL_CMS = [
  { slug: "inventaris", grup: "Inventaris", ket: "Inventaris alat, kelola data, nomenklatur, nilai EM, kalibrasi", href: ["/imms/inventaris", "/imms/data-alat", "/imms/nomenklatur", "/imms/nilai-em", "/imms/kalibrasi", "/imms/kir", "/imms/penghapusan"] },
  { slug: "pemeliharaan", grup: "Pemeliharaan", ket: "Jadwal, pemeliharaan terencana, inspeksi", href: ["/imms/jadwal", "/imms/terencana", "/imms/inspeksi", "/imms/promotif"] },
  { slug: "perbaikan", grup: "Perbaikan", ket: "Keluhan, penilaian, permintaan alat, perintah kerja, persetujuan, Lapor Kerusakan", href: ["/imms/keluhan", "/imms/penilaian", "/imms/permintaan-alat", "/imms/perbaikan", "/imms/persetujuan", "/imms/lapor", "/imms/riwayat"] },
  { slug: "logistik", grup: "Logistik", ket: "Suku cadang & BHP", href: ["/imms/suku-cadang"] },
  { slug: "laporan", grup: "Laporan", ket: "Laporan & indikator, daftar pustaka, jejak audit, sinkron data (STARS, SIMGPS, TRILUX)", href: ["/imms/laporan", "/imms/daftar-pustaka", "/imms/audit", "/imms/sinkron"] },
] as const;
export type SlugModul = (typeof MODUL_CMS)[number]["slug"];
export const HREF_MODUL: ReadonlySet<string> = new Set(MODUL_CMS.flatMap((m) => [...m.href]));
export const GRUP_MODUL: ReadonlySet<string> = new Set(MODUL_CMS.map((m) => m.grup));
export const BATAS_FOTO = 10 * 1024 * 1024; // 10 MB
export const BATAS_VIDEO = 200 * 1024 * 1024; // 200 MB
export const MAKS_MEDIA = 40;
export const POLA_BERKAS_CMS = /^[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm)$/i;

export const HALAMAN_BERANDA = [
  { kunci: "hero", label: "Pembuka" },
  { kunci: "galeri", label: "Galeri" },
  { kunci: "ringkas", label: "Ringkasan angka" },
  { kunci: "pintasan", label: "Pintasan" },
  { kunci: "sorotan", label: "Sorotan" },
  { kunci: "dekat", label: "Lihat lebih dekat" },
  { kunci: "isi", label: "Isi alat" },
  { kunci: "nilai", label: "Nilai EM" },
  { kunci: "stiker", label: "Stiker QR" },
  { kunci: "kalibrasi", label: "Kalibrasi" },
  { kunci: "banding", label: "Dari kertas ke EMAS" },
  { kunci: "cerita", label: "Cerita" },
  { kunci: "fitur", label: "Fitur" },
  { kunci: "lapor", label: "Cara lapor" },
] as const;
const URUTAN_BERANDA_BAWAAN = HALAMAN_BERANDA.map((h) => h.kunci);

export const CMS_BAWAAN: EmasCms = {
  identitas: { nama: "", kepanjangan: "", tagline: "", instansi: "" },
  beranda: {
    labelDosen: "", tombolUtama: "", bilahInfo: "", urutan: [...URUTAN_BERANDA_BAWAAN],
    tampilKisah: true, tampilKartu: true, tampilIndikator: true, tampilPerbaikan: true,
    judulIndikator: "", judulPerbaikan: "",
    kartu: { alat: "", program: "", jadwal: "", keluhan: "" },
  },
  kisah: [{ kata: "", judul: "", teks: "" }, { kata: "", judul: "", teks: "" }, { kata: "", judul: "", teks: "" }],
  menu: {},
  grup: {},
  halaman: {},
  lapor: { judul: "", deskripsi: "", judulPanduan: "", langkah: [{ judul: "", rinci: "", media: "" }, { judul: "", rinci: "", media: "" }, { judul: "", rinci: "", media: "" }] },
  tampilan: { versi: VERSI_BAWAAN, maskot: MASKOT_BAWAAN, aksen: "", logo: "", logoInstansi: "", animasi: "bawaan" },
  media: { aktif: true, publik: true, posisi: "bawah-hero", tampilan: "galeri", scrollLayar: 6, judul: "", keterangan: "", otomatis: true, durasi: 7, suara: false, item: [] },
};

/** Teks bawaan (ditampilkan sebagai contoh di formulir CMS dan dipakai bila isian kosong). */
export const TEKS_BAWAAN = {
  nama: "EMAS", kepanjangan: "Elektromedik: Manajemen Alat dan Servis", tagline: "KENALI. RAWAT. KENDALIKAN.", instansi: "RSUD Cipayung",
  labelDosen: "DASHBOARD DOSEN", tombolUtama: "Lapor kerusakan ›",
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
    const isi: MenuCms = { label: tk(m.label, 40) || undefined, sembunyi: (m.sembunyi === true && !href.startsWith("/imms/cms")) || undefined, urut: Number.isFinite(urut) && m.urut !== "" && m.urut != null ? Math.max(0, Math.min(99, Math.round(urut))) : undefined };
    if (isi.label || isi.sembunyi || isi.urut != null) menu[href] = isi;
  }
  const grup: Record<string, string> = {};
  for (const [k, v] of Object.entries(ob(d.grup)).slice(0, 20)) { const t = tk(v, 40); if (t && k.length <= 40) grup[k] = t; }
  const halaman: Record<string, HalamanCms> = {};
  for (const [href, v] of Object.entries(ob(d.halaman)).slice(0, 80)) {
    if (!/^\/imms(\/[a-z0-9-]+)*$/.test(href)) continue;
    const h = ob(v), isi: HalamanCms = { judul: tk(h.judul, 60) || undefined, petunjuk: tk(h.petunjuk, 600) || undefined };
    if (isi.judul || isi.petunjuk) halaman[href] = isi;
  }
  const kisahMasuk = Array.isArray(d.kisah) ? d.kisah : [];
  const langkahMasuk = Array.isArray(la.langkah) ? la.langkah : [];
  const item: MediaCms[] = (Array.isArray(me.item) ? me.item : []).slice(0, MAKS_MEDIA).map((x) => ob(x)).filter((x) => typeof x.berkas === "string" && POLA_BERKAS_CMS.test(x.berkas)).map((x) => ({
    id: tk(x.id, 40) || String(x.berkas).split(".")[0], berkas: String(x.berkas), jenis: /\.(mp4|webm)$/i.test(String(x.berkas)) ? "video" : "foto",
    judul: tk(x.judul, 120), keterangan: tk(x.keterangan, 400), tampil: bo(x.tampil, true), ukuran: Math.max(0, Number(x.ukuran) || 0), diunggah: tk(x.diunggah, 40),
    ...(x.aset === true ? { aset: true } : {}),
    ...(x.halaman6 === true && x.aset !== true && !/\.(mp4|webm)$/i.test(String(x.berkas)) ? { halaman6: true } : {}),
  }));
  const berkasSah = (v: unknown, fotoSaja: boolean) => { const b = tk(v, 60); return POLA_BERKAS_CMS.test(b) && (!fotoSaja || !/\.(mp4|webm)$/i.test(b)) ? b : ""; };
  const posisi = me.posisi === "atas" || me.posisi === "bawah" ? me.posisi : "bawah-hero";
  return {
    identitas: { nama: tk(id.nama, 24), kepanjangan: tk(id.kepanjangan, 100), tagline: tk(id.tagline, 60), instansi: tk(id.instansi, 80) },
    beranda: {
      labelDosen: tk(be.labelDosen, 60), tombolUtama: tk(be.tombolUtama, 40), bilahInfo: tk(be.bilahInfo, 300),
      urutan: (() => {
        const m = Array.isArray(be.urutan) ? be.urutan.filter((x): x is string => typeof x === "string" && URUTAN_BERANDA_BAWAAN.includes(x as (typeof URUTAN_BERANDA_BAWAAN)[number])) : [];
        const unik = [...new Set(m)];
        return [...unik, ...URUTAN_BERANDA_BAWAAN.filter((x) => !unik.includes(x))];
      })(),
      tampilKisah: bo(be.tampilKisah, B.beranda.tampilKisah), tampilKartu: bo(be.tampilKartu, B.beranda.tampilKartu),
      tampilIndikator: bo(be.tampilIndikator, B.beranda.tampilIndikator), tampilPerbaikan: bo(be.tampilPerbaikan, B.beranda.tampilPerbaikan),
      judulIndikator: tk(be.judulIndikator, 80), judulPerbaikan: tk(be.judulPerbaikan, 80),
      kartu: { alat: tk(ka.alat, 60), program: tk(ka.program, 60), jadwal: tk(ka.jadwal, 60), keluhan: tk(ka.keluhan, 60) },
    },
    kisah: [0, 1, 2].map((i) => { const k = ob(kisahMasuk[i]); return { kata: tk(k.kata, 20), judul: tk(k.judul, 100), teks: tk(k.teks, 400) }; }),
    menu, grup, halaman,
    lapor: {
      judul: tk(la.judul, 80), deskripsi: tk(la.deskripsi, 300), judulPanduan: tk(la.judulPanduan, 80),
      langkah: [0, 1, 2].map((i) => { const l = ob(langkahMasuk[i]); return { judul: tk(l.judul, 40), rinci: tk(l.rinci, 500), media: berkasSah(l.media, false) }; }),
    },
    tampilan: {
      versi: kenaliVersi(ta.versi) ?? VERSI_BAWAAN,
      maskot: MASKOT.find((m) => m.kode === ta.maskot)?.kode ?? MASKOT_BAWAAN,
      aksen: /^#[0-9a-f]{6}$/i.test(tk(ta.aksen, 7)) ? tk(ta.aksen, 7) : "", logo: berkasSah(ta.logo, true), logoInstansi: berkasSah(ta.logoInstansi, true),
      animasi: (ANIMASI.find((a) => a.kode === ta.animasi)?.kode ?? "bawaan") as KodeAnimasi,
    },
    media: {
      aktif: bo(me.aktif, B.media.aktif), publik: bo(me.publik, B.media.publik), posisi,
      tampilan: me.tampilan === "scroll" ? "scroll" : "galeri",
      scrollLayar: Math.max(2, Math.min(12, Math.round(Number(me.scrollLayar) || B.media.scrollLayar))),
      judul: tk(me.judul, 80), keterangan: tk(me.keterangan, 300), otomatis: bo(me.otomatis, B.media.otomatis),
      durasi: Math.max(3, Math.min(60, Math.round(Number(me.durasi) || B.media.durasi))), suara: bo(me.suara, B.media.suara), item,
    },
  };
}
