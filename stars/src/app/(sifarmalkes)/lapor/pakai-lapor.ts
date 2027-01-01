"use client";

import { useEffect, useMemo, useState } from "react";
import { useSaranAlat, type AlatSaran } from "@/components/pemeliharaan/cari-alat";
import { laporanDiisi, type KeadaanLapor } from "@/lib/lapor-isian";
import { MAKS_FOTO_LAPOR, MAKS_VIDEO_LAPOR, ukuranMb } from "@/lib/lapor-media";
import { tambahLaporanSaya } from "@/lib/lokal";
import { bacaIdentitasPelapor, namaPelapor } from "@/lib/pelapor";
import type { RingkasanLapor } from "./sukses-lapor";

/** Isi formulir Lapor Kerusakan (data, saran, lampiran, pengiriman), dipakai bersama oleh STARS (lapor-form.tsx, bertahap)
 *  dan EMAS (lapor-satu.tsx, satu halaman). Yang dikirim ke /api/lapor harus sama dari keduanya. */

export type Unit = { id: number; nama: string };
export type SaranLokasi = { teks: string; unitKerjaId: number; gedung: string | null };
/** Alat terdaftar yang dipilih (dari scan QR, tautan ?alat=, atau pencarian). */
export type AlatQr = { id: number; kode: string; nama: string; nomorSeri: string | null; foto: string | null; unitKerjaId: number; unit: string; lokasi: string | null };

export type IsiLapor = { units: Unit[]; lokasi: SaranLokasi[]; kandidat?: AlatQr[]; pesanQr?: string | null; waAdmin?: string | null; /** true = pengunjung tanpa akun di EMAS: peran, pendamping, kotak informasi, dan kontak ruangan ditampilkan */ tanpaAkun?: boolean };

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();


/** Foto ponsel sering > 5 MB: perkecil di browser (sisi terpanjang 1600 px, JPEG) sebelum dikirim. */
async function perkecilFoto(f: File): Promise<File> {
  if (f.size <= 1.5 * 1024 * 1024) return f;
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob && blob.size < f.size ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}

/** Contoh gejala yang sering dilaporkan: sekali ketuk menambah kalimat awal di uraian keluhan. */
export const CONTOH_GEJALA = ["Alat tidak menyala", "Alarm terus berbunyi", "Muncul pesan error di layar", "Hasil/pembacaan tidak akurat", "Baterai cepat habis", "Bagian fisik rusak/patah", "Bunyi atau bau tidak wajar"] as const;

type Kirim = { tahap: "isi" | "kirim" | "selesai"; persen: number; error: string | null; nomor?: string; ringkasan?: RingkasanLapor };

export function usePakaiLapor({ units, lokasi: daftarLokasi, kandidat = [] }: Pick<IsiLapor, "units" | "lokasi" | "kandidat">) {
  const awal = kandidat.length === 1 ? kandidat[0] : null;
  const [alat, setAlat] = useState<AlatQr | null>(awal);
  const [namaAlat, setNamaAlat] = useState(awal?.nama ?? kandidat[0]?.nama ?? "");
  const [unitId, setUnitId] = useState(awal ? String(awal.unitKerjaId) : "");
  const [unitTeks, setUnitTeks] = useState(awal?.unit ?? "");
  const [unitSalah, setUnitSalah] = useState(false);
  const [lokasi, setLokasi] = useState(awal?.lokasi ?? "");
  // true = isi lokasi berasal dari alat terpilih (boleh ditimpa saat alat diganti); false = diketik/dipilih pengguna
  const [lokasiDariAlat, setLokasiDariAlat] = useState(Boolean(awal?.lokasi));
  const [foto, setFoto] = useState<File | null>(null);
  const [ttd, setTtd] = useState<Blob | null>(null);
  const [caraTtd, setCaraTtd] = useState<"goresan" | "tte">("goresan");
  const [video, setVideo] = useState<File | null>(null);
  const [pesanMedia, setPesanMedia] = useState<string | null>(null);
  const [kirim, setKirim] = useState<Kirim>({ tahap: "isi", persen: 0, error: null });
  const [isian, setIsian] = useState({ keluhan: "", prioritas: "Normal", pelapor: "", peran: "", peranLain: "", pendamping: "", kontak: "" });

  const keadaan: KeadaanLapor = { alatId: alat?.id ?? null, namaAlat, unit: unitTeks, lokasi, ...isian, caraTtd, foto, video, ttd };
  const [keadaanAwal] = useState(keadaan); // termasuk yang terisi otomatis dari tautan QR
  const diisi = laporanDiisi(keadaan, keadaanAwal);

  const fotoUrl = useMemo(() => (foto ? URL.createObjectURL(foto) : null), [foto]);
  const videoUrl = useMemo(() => (video ? URL.createObjectURL(video) : null), [video]);
  useEffect(() => () => { if (fotoUrl) URL.revokeObjectURL(fotoUrl); }, [fotoUrl]);
  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  // --- 1) alat ---
  const { saran: saranAlat, memuat } = useSaranAlat(namaAlat, { unitId: unitId || null, lewati: alat?.nama ?? null });
  function pilihAlat(a: AlatSaran | AlatQr) {
    const nama = "merek" in a ? (a.merek ? `${a.nama} (${a.merek})` : a.nama) : a.nama;
    const lok = "ruangan" in a ? a.ruangan : a.lokasi;
    setAlat({ id: a.id, kode: a.kode, nama, nomorSeri: a.nomorSeri, foto: a.foto, unitKerjaId: a.unitKerjaId, unit: a.unit, lokasi: lok });
    setNamaAlat(nama); setUnitId(String(a.unitKerjaId)); setUnitTeks(a.unit); setUnitSalah(false);
    if (lok && (!lokasi.trim() || lokasiDariAlat)) { setLokasi(lok); setLokasiDariAlat(true); }
  }

  // --- 2) unit kerja ---
  const namaUnitTerpilih = units.find((u) => String(u.id) === unitId)?.nama ?? null;
  const saranUnit = useMemo(() => {
    const k = norm(unitTeks);
    return (k && unitTeks !== namaUnitTerpilih ? units.filter((u) => norm(u.nama).includes(k)) : units).slice(0, 60);
  }, [unitTeks, units, namaUnitTerpilih]);
  function ketikUnit(v: string) {
    setUnitTeks(v); setUnitSalah(false);
    const pas = units.find((u) => norm(u.nama) === norm(v));
    setUnitId(pas ? String(pas.id) : "");
  }

  // --- 3) rincian lokasi ---
  const saranLokasi = useMemo(() => {
    const k = norm(lokasi);
    const u = Number(unitId) || null;
    if (!u && k.length < 2) return [];
    return daftarLokasi.filter((l) => (!u || l.unitKerjaId === u) && (!k || norm(l.teks).includes(k)) && norm(l.teks) !== k).slice(0, 12);
  }, [lokasi, unitId, daftarLokasi]);
  const namaUnit = (id: number) => units.find((u) => u.id === id)?.nama ?? "";

  // --- 4) foto & video ---
  async function pilihFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = ""; setPesanMedia(null);
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setPesanMedia("Foto harus berformat JPG, PNG, atau WEBP."); return; }
    const kecil = await perkecilFoto(f);
    if (kecil.size > MAKS_FOTO_LAPOR) { setPesanMedia(`Foto ${ukuranMb(kecil.size)} — melebihi 5 MB.`); return; }
    setFoto(kecil);
  }
  function pilihVideo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = ""; setPesanMedia(null);
    if (!f) return;
    if (!/^video\/(mp4|quicktime|webm)$/.test(f.type) && !/\.(mp4|mov|webm)$/i.test(f.name)) { setPesanMedia("Video harus berformat MP4, MOV, atau WEBM."); return; }
    if (f.size > MAKS_VIDEO_LAPOR) { setPesanMedia(`Video ${ukuranMb(f.size)} — melebihi 20 MB. Rekam lebih singkat (±10–20 detik).`); return; }
    setVideo(f);
  }

  const tambahGejala = (g: string) => setIsian((s) => ({ ...s, keluhan: s.keluhan.trim() ? `${s.keluhan.trim()} ${g}.` : `${g}.` }));
  const unitTidakDikenal = Boolean(unitTeks.trim() && !unitId);
  /** Tolak kirim bila teks unit tidak cocok dengan daftar. */
  function tolakUnit() { setUnitSalah(true); setKirim({ tahap: "isi", persen: 0, error: "Unit kerja tidak ditemukan. Pilih dari daftar, atau kosongkan isian unit." }); }

  /** Kirim isian formulir beserta lampiran. Pemeriksaan isian wajib dilakukan pemanggil. */
  function kirimData(form: HTMLFormElement) {
    const fd = new FormData(form);
    fd.set("alatId", alat ? String(alat.id) : "");
    fd.set("unitKerjaId", unitId);
    if (foto) fd.set("foto", foto);
    if (video) fd.set("video", video);
    if (caraTtd === "goresan" && ttd) fd.set("ttd", ttd, "ttd.png");
    if (caraTtd === "tte") fd.set("tte", "1");
    setKirim({ tahap: "kirim", persen: 0, error: null });
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/lapor");
    xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) setKirim((k) => ({ ...k, persen: Math.round((ev.loaded / ev.total) * 100) })); };
    xhr.onload = () => {
      let data: { nomor?: string; kodeLacak?: string; error?: string } = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* bukan JSON */ }
      if (xhr.status === 200 && data.nomor && data.kodeLacak) {
        tambahLaporanSaya({ nomor: data.nomor, kode: data.kodeLacak, namaAlat: String(fd.get("namaAlat") ?? ""), waktu: new Date().toISOString() });
        const t = (k: string) => String(fd.get(k) ?? "").trim() || null;
        const siapa = fd.has("peranPelapor") ? bacaIdentitasPelapor({ peran: fd.get("peranPelapor"), lain: fd.get("peranLain"), pendamping: fd.get("pendamping") }) : null;
        const ringkasan: RingkasanLapor = {
          nomor: data.nomor, kode: data.kodeLacak, namaAlat: t("namaAlat") ?? "-", kodeAlat: alat?.kode ?? null,
          unit: units.find((u) => String(u.id) === unitId)?.nama ?? null, lokasi: t("lokasi"),
          pelapor: namaPelapor({ pelapor: t("pelapor") ?? "-", ...(siapa && !("error" in siapa) ? siapa : {}) }), kontak: t("kontak"), prioritas: t("prioritas") ?? "Normal", keluhan: t("keluhan") ?? "-", waktu: new Date().toISOString(),
        };
        setKirim({ tahap: "selesai", persen: 100, error: null, nomor: data.nomor, ringkasan });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else setKirim({ tahap: "isi", persen: 0, error: data.error ?? `Gagal mengirim (kode ${xhr.status}).` });
    };
    xhr.onerror = () => setKirim({ tahap: "isi", persen: 0, error: "Koneksi terputus saat mengirim. Periksa jaringan lalu coba lagi." });
    xhr.send(fd);
  }

  return {
    alat, setAlat, pilihAlat, namaAlat, setNamaAlat, saranAlat, memuat,
    unitId, setUnitId, unitTeks, setUnitTeks, unitSalah, setUnitSalah, saranUnit, ketikUnit, namaUnitTerpilih, namaUnit, unitTidakDikenal, tolakUnit,
    lokasi, setLokasi, setLokasiDariAlat, saranLokasi,
    foto, setFoto, fotoUrl, pilihFoto, video, setVideo, videoUrl, pilihVideo, pesanMedia,
    setTtd, ttd, caraTtd, setCaraTtd, isian, setIsian, tambahGejala, kirim, setKirim, kirimData, diisi,
  };
}
