"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Building2, Camera, Check, Circle, ExternalLink, Lightbulb, Loader2, MapPin, ScanQrCode, Search, Send, Video, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Combobox, Sorot } from "@/components/ui/combobox";
import { BarisSaranAlat, FotoKecilAlat, useSaranAlat, type AlatSaran } from "@/components/pemeliharaan/cari-alat";
import { PRIORITAS } from "@/lib/pemeliharaan";
import { MAKS_FOTO_LAPOR, MAKS_VIDEO_LAPOR, TERIMA_FOTO_LAPOR, TERIMA_VIDEO_LAPOR, ukuranMb } from "@/lib/lapor-media";
import { urlDetailAlat } from "@/lib/dokumen-alat";
import { bukaScan, tambahLaporanSaya } from "@/lib/lokal";
import { cn } from "@/lib/utils";
import { SuksesLapor, type RingkasanLapor } from "./sukses-lapor";
import { TtdCoret } from "@/components/ttd-coret";
import { useTautanEmas } from "@/lib/tautan-emas";

type Unit = { id: number; nama: string };
export type SaranLokasi = { teks: string; unitKerjaId: number; gedung: string | null };
/** Alat terdaftar yang dipilih (dari scan QR, tautan ?alat=, atau pencarian). */
export type AlatQr = { id: number; kode: string; nama: string; nomorSeri: string | null; foto: string | null; unitKerjaId: number; unit: string; lokasi: string | null };

const L = "grid gap-1 text-sm font-medium text-navy-800";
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

const LANGKAH = [
  { judul: "Scan atau cari", ket: "Alat apa dan di mana" },
  { judul: "Cerita masalah", ket: "Gejala, urgensi, foto/video" },
  { judul: "Nama dan kirim", ket: "Kontak dan periksa ulang" },
] as const;

/** Contoh gejala yang sering dilaporkan: sekali ketuk menambah kalimat awal di uraian keluhan. */
const CONTOH_GEJALA = ["Alat tidak menyala", "Alarm terus berbunyi", "Muncul pesan error di layar", "Hasil/pembacaan tidak akurat", "Baterai cepat habis", "Bagian fisik rusak/patah", "Bunyi atau bau tidak wajar"] as const;

/** Kotak arahan per langkah: daftar hal yang membuat laporan lengkap, dicentang otomatis saat terpenuhi. */
function ArahanLangkah({ butir }: { butir: { ok: boolean; teks: React.ReactNode; wajib?: boolean }[] }) {
  const kurang = butir.filter((b) => !b.ok).length;
  return (
    <div role="status" aria-live="polite" className={cn("rounded-xl border p-3 text-sm", kurang ? "border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100" : "border-teal-200 bg-teal-50/80 text-teal-950 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-100")}>
      <p className="mb-1.5 flex items-center gap-1.5 font-semibold"><Lightbulb className="size-4 shrink-0" aria-hidden /> {kurang ? "Agar laporan lengkap dan cepat ditangani:" : "Langkah ini sudah lengkap. Lanjutkan."}</p>
      <ul className="grid gap-1">
        {butir.map((b, i) => (
          <li key={i} className={cn("flex items-start gap-2", b.ok && "opacity-70")}>
            {b.ok ? <Check className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 opacity-50" aria-hidden />}
            <span>{b.teks}{b.wajib && !b.ok && <span className="ml-1 text-red-600">(wajib)</span>}<span className="sr-only">{b.ok ? " — sudah" : " — belum"}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Kirim = { tahap: "isi" | "kirim" | "selesai"; persen: number; error: string | null; nomor?: string; ringkasan?: RingkasanLapor };

export function LaporForm({ units, lokasi: daftarLokasi, kandidat = [], pesanQr = null, waAdmin = null }: { units: Unit[]; lokasi: SaranLokasi[]; kandidat?: AlatQr[]; pesanQr?: string | null; waAdmin?: string | null }) {
  const { ubah: ubahTautan } = useTautanEmas();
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
  const formRef = useRef<HTMLFormElement>(null);
  const [langkah, setLangkah] = useState(0);
  const [isian, setIsian] = useState({ keluhan: "", prioritas: "Normal", pelapor: "", kontak: "" });
  const langkahRef = useRef<(HTMLDivElement | null)[]>([]);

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

  /** Periksa isian wajib pada langkah k; fokus ke isian pertama yang belum valid. */
  function cekLangkah(k: number) {
    if (k === 0 && unitTeks.trim() && !unitId) { setUnitSalah(true); setKirim({ tahap: "isi", persen: 0, error: "Unit kerja tidak ditemukan. Pilih dari daftar, atau kosongkan isian unit." }); return false; }
    const el = langkahRef.current[k];
    const salah = el ? [...el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input,textarea,select")].find((x) => !x.checkValidity()) : null;
    if (salah) { salah.reportValidity(); salah.focus(); return false; }
    setKirim((s) => ({ ...s, error: null }));
    return true;
  }
  function keLangkah(k: number) {
    if (k > langkah) for (let j = langkah; j < k; j++) if (!cekLangkah(j)) { setLangkah(j); return; }
    setLangkah(k);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function kirimLaporan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (langkah < LANGKAH.length - 1) { keLangkah(langkah + 1); return; }
    for (let j = 0; j < LANGKAH.length; j++) if (!cekLangkah(j)) { setLangkah(j); return; }
    if (unitTeks.trim() && !unitId) { setUnitSalah(true); setKirim({ tahap: "isi", persen: 0, error: "Unit kerja tidak ditemukan. Pilih dari daftar, atau kosongkan isian unit." }); return; }
    const fd = new FormData(e.currentTarget);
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
        const ringkasan: RingkasanLapor = {
          nomor: data.nomor, kode: data.kodeLacak, namaAlat: t("namaAlat") ?? "-", kodeAlat: alat?.kode ?? null,
          unit: units.find((u) => String(u.id) === unitId)?.nama ?? null, lokasi: t("lokasi"),
          pelapor: t("pelapor") ?? "-", kontak: t("kontak"), prioritas: t("prioritas") ?? "Normal", keluhan: t("keluhan") ?? "-", waktu: new Date().toISOString(),
        };
        setKirim({ tahap: "selesai", persen: 100, error: null, nomor: data.nomor, ringkasan });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else setKirim({ tahap: "isi", persen: 0, error: data.error ?? `Gagal mengirim (kode ${xhr.status}).` });
    };
    xhr.onerror = () => setKirim({ tahap: "isi", persen: 0, error: "Koneksi terputus saat mengirim. Periksa jaringan lalu coba lagi." });
    xhr.send(fd);
  }

  if (kirim.tahap === "selesai" && kirim.ringkasan) return <SuksesLapor r={kirim.ringkasan} waAdmin={waAdmin} />;

  const mengirim = kirim.tahap === "kirim";
  const akhir = langkah === LANGKAH.length - 1;
  const kel = isian.keluhan.trim();
  const arahan = [
    [
      { ok: Boolean(alat), teks: <>Pilih alat dari daftar saran (atau <b>Scan QR</b> pada stiker alat) agar laporan tertaut ke data inventaris.</> },
      { ok: Boolean(namaAlat.trim()), teks: "Tulis nama/jenis alat bila alat tidak ada di daftar.", wajib: true },
      { ok: Boolean(unitId), teks: "Pilih unit kerja tempat alat berada." },
      { ok: lokasi.trim().length >= 3, teks: "Isi rincian ruangan, mis. \"Ruang ICU, bed 3\", supaya teknisi langsung menemukan alat." },
    ],
    [
      { ok: kel.length >= 15, teks: "Jelaskan gejalanya (minimal satu kalimat). Ketuk contoh gejala di bawah bila perlu.", wajib: true },
      { ok: /sejak|tadi|pagi|siang|sore|malam|kemarin|hari|jam|pukul|minggu|bulan/i.test(kel), teks: "Sebutkan kapan mulai terjadi (mis. \"sejak pagi ini\")." },
      { ok: /pasien|layanan|pelayanan|tidak bisa dipakai|tidak dapat dipakai|terganggu|ditunda|cadangan|dipindah/i.test(kel), teks: "Sebutkan dampaknya ke pelayanan (mis. \"pasien dipindah ke alat cadangan\")." },
      { ok: Boolean(foto || video), teks: "Lampirkan foto layar/bagian yang rusak, atau video singkat saat alarm berbunyi." },
    ],
    [
      { ok: isian.pelapor.trim().length >= 3, teks: "Tulis nama lengkap Anda.", wajib: true },
      { ok: /\d{9,}/.test(isian.kontak.replace(/\D/g, "")), teks: "Isi nomor WhatsApp agar teknisi bisa menghubungi dan Anda menerima salinan laporan." },
      { ok: caraTtd === "tte" || Boolean(ttd), teks: "Tanda tangani laporan: goresan jari atau TTE ber-QR (opsional, tercetak di PDF laporan)." },
    ],
  ][langkah];
  const tambahGejala = (g: string) => setIsian((s) => ({ ...s, keluhan: s.keluhan.trim() ? `${s.keluhan.trim()} ${g}.` : `${g}.` }));
  const panel = (k: number) => cn("grid gap-4 sm:grid-cols-2 [&>*]:min-w-0", langkah !== k && "hidden");
  return (
    <form ref={formRef} onSubmit={kirimLaporan} noValidate className="grid scroll-mt-20 overflow-hidden rounded-2xl border bg-card shadow-card md:grid-cols-[230px_1fr] [&>*]:min-w-0">
      {/* Panel langkah (kiri, gelap) */}
      <aside className="bg-navy-800 p-4 text-white md:p-5 dark:bg-[#0b1220]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-200">Lapor kerusakan · {langkah + 1}/{LANGKAH.length}</p>
        <ol className="mt-3 flex gap-2 md:grid md:gap-1">
          {LANGKAH.map((l, k) => (
            <li key={l.judul} className="min-w-0 flex-1">
              <button type="button" onClick={() => keLangkah(k)} aria-current={k === langkah ? "step" : undefined}
                className={cn("flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left text-sm transition md:p-2", k === langkah ? "bg-white/10" : "hover:bg-white/5")}>
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold", k < langkah ? "border-teal-400 bg-teal-400 text-navy-900" : k === langkah ? "border-teal-300 text-teal-200" : "border-white/30 text-white/60")}>
                  {k < langkah ? <Check className="size-3.5" /> : k + 1}
                </span>
                <span className="hidden min-w-0 sm:block">
                  <span className={cn("block truncate font-semibold", k > langkah && "text-white/70")}>{l.judul}</span>
                  <span className="block truncate text-xs text-white/55">{l.ket}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
        {(alat || namaAlat) && (
          <div className="mt-4 hidden rounded-lg bg-white/5 p-3 text-xs md:block">
            <p className="text-white/55">Alat</p>
            <p className="truncate font-semibold">{alat?.nama ?? namaAlat}</p>
            {(namaUnitTerpilih || lokasi) && <p className="mt-1 truncate text-white/70">{[namaUnitTerpilih, lokasi].filter(Boolean).join(" · ")}</p>}
            {langkah > 1 && isian.prioritas && <p className="mt-1 text-white/70">Urgensi: {isian.prioritas}</p>}
          </div>
        )}
        <Button type="button" variant="outline" size="sm" onClick={bukaScan} className="mt-4 hidden w-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white md:inline-flex"><ScanQrCode /> Scan QR alat</Button>
      </aside>

      <div className="grid content-start gap-4 p-4 sm:p-6 [&>*]:min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-navy-800 dark:text-white">{LANGKAH[langkah].judul}</h2>
            <p className="text-sm text-muted-foreground">{langkah === 0 ? "Ketik nama alat, unit, atau lokasi — pilihan muncul otomatis." : langkah === 1 ? "Jelaskan masalahnya; foto atau video membantu teknisi." : "Isi nama Anda lalu periksa ringkasan sebelum mengirim."}</p>
          </div>
          {langkah === 0 && <Button type="button" variant="outline" size="sm" onClick={bukaScan} className="md:hidden"><ScanQrCode /> Scan QR alat</Button>}
        </div>
        {kirim.error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><XCircle className="mt-0.5 size-4 shrink-0" /> {kirim.error}</p>
        )}
        {pesanQr && langkah === 0 && (
          <p className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900"><ScanQrCode className="mt-0.5 size-4 shrink-0" /> {pesanQr}</p>
        )}

        <ArahanLangkah butir={arahan} />

        {/* Langkah 1 — alat & lokasi */}
        <div ref={(el) => { langkahRef.current[0] = el; }} className={panel(0)}>
        {kandidat.length > 1 && (
          <label className={cn(L, "sm:col-span-2")}>
            Pilih alat sesuai QR
            <Select value={alat ? String(alat.id) : ""} onChange={(e) => { const a = kandidat.find((k) => String(k.id) === e.target.value); if (a) pilihAlat(a); else setAlat(null); }}>
              <option value="">— pilih unit alat yang dimaksud ({kandidat.length} cocok) —</option>
              {kandidat.map((k) => <option key={k.id} value={k.id}>{k.nama} — {k.lokasi ? `${k.lokasi}, ` : ""}{k.unit}</option>)}
            </Select>
          </label>
        )}

        <div className={cn(L, "sm:col-span-2")}>
          <label htmlFor="lapor-alat">Nama / jenis alat yang bermasalah <span className="text-red-600">*</span></label>
          <Combobox
            id="lapor-alat" name="namaAlat" required maxLength={200} value={namaAlat} ikon={<Search className="size-4" />}
            placeholder="Cari nama alat, merek, atau nomor seri… (mis. Infusion Pump, Ventilator)"
            onValueChange={(v) => { setNamaAlat(v); if (alat && v !== alat.nama) setAlat(null); }}
            saran={saranAlat} kunciSaran={(a) => a.id} memuat={memuat} onPilih={pilihAlat}
            renderSaran={(a) => <BarisSaranAlat a={a} kunci={namaAlat} />}
            kosong={<>Tidak ada alat terdaftar yang cocok{unitId ? " di unit ini" : ""}. Nama yang Anda ketik tetap bisa dikirim.</>}
          />
          {alat ? (
            <div className="flex items-center gap-3 rounded-lg border border-teal-200 bg-teal-50/60 p-2.5 font-normal">
              <FotoKecilAlat foto={alat.foto} nama={alat.nama} ukuran={44} />
              <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                <p className="truncate text-sm font-semibold text-navy-800">{alat.nama}</p>
                <p className="truncate">{alat.nomorSeri ? <>SN <span className="font-mono">{alat.nomorSeri}</span> · </> : null}{alat.unit}{alat.lokasi ? ` · ${alat.lokasi}` : ""}</p>
                <Link href={ubahTautan(urlDetailAlat(alat.kode)) ?? urlDetailAlat(alat.kode)} className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline">Lihat detail inventaris <ExternalLink className="size-3" /></Link>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => { setAlat(null); setNamaAlat(""); }} aria-label="Bukan alat ini, ganti"><X /> Ganti</Button>
            </div>
          ) : (
            <span className="text-xs font-normal text-muted-foreground">Pilih dari daftar agar laporan langsung tertaut ke alat terdaftar. Alat yang belum terdaftar cukup diketik namanya.</span>
          )}
        </div>

        <div className={L}>
          <label htmlFor="lapor-unit">Unit kerja / lokasi</label>
          <Combobox
            id="lapor-unit" value={unitTeks} ikon={<Building2 className="size-4" />} placeholder="Cari unit kerja… (opsional)" bukaSaatFokus
            onValueChange={ketikUnit} onBlur={() => setUnitSalah(Boolean(unitTeks.trim() && !unitId))} aria-invalid={unitSalah}
            saran={saranUnit} kunciSaran={(u) => u.id} onPilih={(u) => { setUnitId(String(u.id)); setUnitTeks(u.nama); setUnitSalah(false); }}
            renderSaran={(u) => <span className={cn(String(u.id) === unitId && "font-semibold text-teal-800")}><Sorot teks={u.nama} kunci={unitTeks === namaUnitTerpilih ? "" : unitTeks} /></span>}
            kosong="Unit tidak ditemukan — periksa ejaan."
          />
          {unitSalah && <span className="text-xs font-normal text-red-700">Pilih unit dari daftar, atau kosongkan.</span>}
        </div>

        <div className={L}>
          <label htmlFor="lapor-lokasi">Rincian lokasi</label>
          <Combobox
            id="lapor-lokasi" name="lokasi" maxLength={200} value={lokasi} ikon={<MapPin className="size-4" />} bukaSaatFokus
            placeholder={unitId ? "Pilih/ketik ruangan, mis. Ruang PERINA, bed 3" : "Ketik ruangan, mis. Ruang PERINA, bed 3"}
            onValueChange={(v) => { setLokasi(v); setLokasiDariAlat(false); }} saran={saranLokasi} kunciSaran={(l) => `${l.unitKerjaId}|${l.teks}`} onPilih={(l) => { setLokasi(l.teks); setLokasiDariAlat(false); }}
            renderSaran={(l) => (
              <span className="block">
                <span className="block text-navy-800"><Sorot teks={l.teks} kunci={lokasi} /></span>
                {(!unitId || l.gedung) && <span className="block text-xs text-muted-foreground">{[!unitId ? namaUnit(l.unitKerjaId) : null, l.gedung].filter(Boolean).join(" · ")}</span>}
              </span>
            )}
          />
        </div>

        </div>

        {/* Langkah 2 — keluhan & bukti */}
        <div ref={(el) => { langkahRef.current[1] = el; }} className={panel(1)}>
        <div className={cn(L, "sm:col-span-2")}>
          <label htmlFor="lapor-keluhan">Uraian keluhan / kerusakan <span className="text-red-600">*</span></label>
          <textarea id="lapor-keluhan" name="keluhan" required value={isian.keluhan} onChange={(e) => setIsian((s) => ({ ...s, keluhan: e.target.value }))} maxLength={2000} rows={4}
            className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground"
            placeholder={"Contoh: Infusion pump alarm \"occlusion\" terus berbunyi walau selang sudah dicek, sejak pagi ini. Pasien dipindah ke pump cadangan."} />
          <span className="flex flex-wrap gap-1.5 font-normal" aria-label="Contoh gejala">
            {CONTOH_GEJALA.map((g) => (
              <button key={g} type="button" onClick={() => tambahGejala(g)} className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs text-teal-800 transition hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-100">+ {g}</button>
            ))}
          </span>
        </div>
        <label className={L}>
          Tingkat urgensi
          <Select name="prioritas" value={isian.prioritas} onChange={(e) => setIsian((s) => ({ ...s, prioritas: e.target.value }))}>
            {PRIORITAS.map((p) => <option key={p} value={p}>{p}</option>)}
          </Select>
        </label>

        <fieldset className="grid gap-1.5 text-sm">
          <legend className="mb-1 font-medium text-navy-800">Foto / video (opsional)</legend>
          <div className="grid grid-cols-2 gap-2">
            <label className={cn("flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input bg-card px-2 text-sm font-medium text-teal-700 transition hover:border-teal-400 hover:bg-teal-50 focus-within:ring-2 focus-within:ring-teal-300", foto && "border-teal-300 bg-teal-50")}>
              <Camera className="size-4" aria-hidden /> {foto ? "Ganti foto" : "Foto"}
              <input type="file" accept={TERIMA_FOTO_LAPOR} className="sr-only" onChange={pilihFoto} aria-describedby="ket-media" />
            </label>
            <label className={cn("flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input bg-card px-2 text-sm font-medium text-teal-700 transition hover:border-teal-400 hover:bg-teal-50 focus-within:ring-2 focus-within:ring-teal-300", video && "border-teal-300 bg-teal-50")}>
              <Video className="size-4" aria-hidden /> {video ? "Ganti video" : "Video"}
              <input type="file" accept={TERIMA_VIDEO_LAPOR} className="sr-only" onChange={pilihVideo} aria-describedby="ket-media" />
            </label>
          </div>
          <span id="ket-media" className="text-xs text-muted-foreground">Foto JPG/PNG maks 5 MB (foto besar diperkecil otomatis) · Video MP4/MOV/WEBM maks 20 MB (±10–20 detik).</span>
          {pesanMedia && <span role="alert" className="text-xs text-red-700">{pesanMedia}</span>}
        </fieldset>

        {(foto || video) && (
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            {foto && fotoUrl && (
              <figure className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob:) */}
                <img src={fotoUrl} alt="Pratinjau foto" className="h-28 w-36 rounded-lg border object-cover" />
                <figcaption className="mt-1 text-xs text-muted-foreground">Foto · {ukuranMb(foto.size)}</figcaption>
                <button type="button" onClick={() => setFoto(null)} aria-label="Hapus foto" className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-navy-800 text-white shadow"><X className="size-3.5" /></button>
              </figure>
            )}
            {video && videoUrl && (
              <figure className="relative">
                <video src={videoUrl} controls playsInline preload="metadata" className="h-28 w-48 rounded-lg border bg-black object-contain" />
                <figcaption className="mt-1 max-w-48 truncate text-xs text-muted-foreground">Video · {ukuranMb(video.size)}</figcaption>
                <button type="button" onClick={() => setVideo(null)} aria-label="Hapus video" className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-navy-800 text-white shadow"><X className="size-3.5" /></button>
              </figure>
            )}
          </div>
        )}
        </div>

        {/* Langkah 3 — pelapor & ringkasan */}
        <div ref={(el) => { langkahRef.current[2] = el; }} className={panel(2)}>
        <label className={L}>
          Nama pelapor <span className="text-red-600">*</span>
          <Input name="pelapor" required value={isian.pelapor} onChange={(e) => setIsian((s) => ({ ...s, pelapor: e.target.value }))} maxLength={120} placeholder="Nama Anda" autoComplete="name" />
        </label>
        <label className={L}>
          No. WhatsApp / kontak
          <Input name="kontak" maxLength={120} value={isian.kontak} onChange={(e) => setIsian((s) => ({ ...s, kontak: e.target.value }))} placeholder="mis. 0812xxxxxxx (untuk salinan laporan via WA)" autoComplete="tel" inputMode="tel" />
        </label>
        <fieldset className="grid gap-2 sm:col-span-2">
          <legend className="mb-1 text-sm font-medium">Tanda tangan pelapor <span className="font-normal text-muted-foreground">(opsional)</span></legend>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {([["goresan", "Goresan jari", "Tanda tangan digores di layar"], ["tte", "TTE ber-QR", "Tanda tangan elektronik yang bisa diverifikasi"]] as const).map(([v, j, k]) => (
              <label key={v} className={cn("cursor-pointer rounded-xl border p-3 text-sm transition", caraTtd === v ? "border-sky-500 bg-sky-50 ring-2 ring-sky-500/30 dark:bg-sky-950/40" : "hover:bg-muted/50")}>
                <input type="radio" name="cara-ttd" value={v} checked={caraTtd === v} onChange={() => setCaraTtd(v)} className="sr-only" />
                <span className="block font-semibold">{j}</span><span className="block text-xs text-muted-foreground">{k}</span>
              </label>
            ))}
          </div>
          {caraTtd === "goresan" ? <TtdCoret onUbah={setTtd} ket="Goreskan tanda tangan dengan jari; dicetak di PDF laporan." />
            : <p className="rounded-xl border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">Saat Anda menekan Kirim, EMAS membuat tanda tangan elektronik atas nama <b className="text-foreground">{isian.pelapor.trim() || "pelapor"}</b> beserta waktu kirim dan sidik isi laporan. Di PDF laporan, tanda tangan ini tampil sebagai kode QR yang bisa dicek keasliannya di halaman Verifikasi.</p>}
        </fieldset>
          <dl className="grid gap-2 rounded-xl border bg-muted/40 p-3 text-sm sm:col-span-2 sm:grid-cols-2">
            <div className="min-w-0"><dt className="text-xs text-muted-foreground">Alat</dt><dd className="truncate font-medium">{alat?.nama ?? (namaAlat || "—")}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-muted-foreground">Unit · lokasi</dt><dd className="truncate font-medium">{[namaUnitTerpilih, lokasi].filter(Boolean).join(" · ") || "—"}</dd></div>
            <div className="min-w-0 sm:col-span-2"><dt className="text-xs text-muted-foreground">Keluhan</dt><dd className="line-clamp-3 font-medium">{isian.keluhan || "—"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Urgensi</dt><dd className="font-medium">{isian.prioritas}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Lampiran</dt><dd className="font-medium">{[foto && "1 foto", video && "1 video"].filter(Boolean).join(", ") || "—"}</dd></div>
          </dl>
        </div>

        {mengirim && (foto || video) && (
          <div className="grid gap-1" aria-live="polite">
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-teal-500 transition-[width]" style={{ width: `${kirim.persen}%` }} /></div>
            <p className="text-xs text-muted-foreground">Mengunggah lampiran… {kirim.persen}%</p>
          </div>
        )}

        <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t pt-4 sm:flex-row sm:items-center">
          {langkah > 0
            ? <Button type="button" variant="ghost" onClick={() => keLangkah(langkah - 1)} disabled={mengirim}><ArrowLeft /> Kembali</Button>
            : <p className="text-xs text-muted-foreground">Data ini dipakai untuk penanganan pemeliharaan alat, bukan dipublikasikan.</p>}
          <Button type="submit" variant="teal" size="lg" disabled={mengirim} className="emas-tombol-glow">
            {akhir ? <>{mengirim ? <Loader2 className="animate-spin" /> : <Send />} Kirim laporan</> : <>Lanjut <ArrowRight /></>}
          </Button>
        </div>
      </div>
    </form>
  );
}
