import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Lock, Send } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { inp, rp } from "@/lib/aksi-admin";
import { Flash } from "@/components/admin/flash";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { batasBatchAspak, tulisAspakAktif } from "@/lib/integrations/aspak/client";
import { alatTerpasang, jenisDikenal, rencanaKirim, saranJenis, saranRuang, type Pilihan, type Rencana } from "@/lib/integrations/aspak/kirim";
import { DAYA_ASPAK, KONDISI_ASPAK, PENDANAAN_ASPAK, PRODUK_ASPAK, kodeKondisi, kodePendanaan } from "@/lib/integrations/aspak/tulis";
import { cn } from "@/lib/utils";
import { hapusPetaJenis, hapusPetaRuang, kirimAspak, simpanPetaJenis, simpanPetaRuang } from "./actions";

export const metadata: Metadata = { title: "Kirim ke ASPAK" };
export const dynamic = "force-dynamic";

const HAL = "/admin/aspak-rekon/kirim";
type SP = Record<string, string | string[] | undefined>;
const satu = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const angka = (v: string | undefined) => (v == null || v === "" || !Number.isInteger(Number(v)) ? null : Number(v));
const waktu = (d: Date) => d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const WARNA: Record<string, string> = { TERKIRIM: "bg-emerald-100 text-emerald-800", GAGAL: "bg-red-100 text-red-800", DILEWATI: "bg-slate-200 text-slate-700" };

export default async function KirimAspakPage({ searchParams }: { searchParams: Promise<SP> }) {
  await sesiHalaman("Admin");
  const sp = await searchParams;
  const ruangId = Number(satu(sp.ruang)) || null;
  const bolehUbah = process.env.STARS_MODE !== "internet";
  const tulis = tulisAspakAktif(), batas = batasBatchAspak();
  const terpasang = await alatTerpasang();
  const [nRef, perRuang, ruanganSemua, petaRuangSemua] = await Promise.all([
    prisma.aspakRuangRef.count(),
    prisma.alat.groupBy({ by: ["ruanganId"], where: { aktif: true, ruanganId: { not: null }, id: { notIn: [...terpasang] } }, _count: true }),
    prisma.ruangan.findMany({ select: { id: true, nama: true, unitKerja: { select: { nama: true } } }, orderBy: [{ unitKerja: { nama: "asc" } }, { nama: "asc" }] }),
    prisma.aspakPetaRuang.findMany({ select: { ruanganId: true } }),
  ]);
  const jumlahRuang = new Map(perRuang.map((r) => [r.ruanganId!, r._count]));
  const sudahPeta = new Set(petaRuangSemua.map((p) => p.ruanganId));
  const ruangan = ruanganSemua.filter((r) => jumlahRuang.has(r.id));
  const tanpaRuang = await prisma.alat.count({ where: { aktif: true, ruanganId: null, id: { notIn: [...terpasang] } } });
  const ini = ruangan.find((r) => r.id === ruangId) ?? ruanganSemua.find((r) => r.id === ruangId);

  return (
    <div className="grid gap-4">
      <Flash ok={satu(sp.ok)} error={satu(sp.error)} />
      <Card>
        <CardHeader>
          <Link href="/admin/aspak-rekon?tab=stars" className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:underline"><ArrowLeft className="size-3" aria-hidden /> Rekonsiliasi ASPAK</Link>
          <CardTitle>Kirim alat STARS ke ASPAK (tahap 2)</CardTitle>
          <CardDescription>
            Pilih ruangan STARS → tetapkan padanan ruang &amp; jenis alat ASPAK → centang alat yang siap → <strong>Pratinjau</strong> → <strong>Kirim</strong>.
            STARS hanya <em>menambah</em> alat di ASPAK (Input Data › Alat); tidak mengubah atau menghapus data ASPAK yang sudah ada, dan tidak mengubah data alat STARS.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className={cn("flex flex-wrap items-center gap-2 rounded-lg p-3 text-sm", tulis ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900")}>
            {tulis ? <CheckCircle2 className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
            {tulis ? <>Penulisan ASPAK <strong>aktif</strong> · maksimal <strong>{batas}</strong> alat per batch.</> : <>Penulisan ASPAK <strong>nonaktif</strong> (ASPAK_TULIS_AKTIF bukan true di .env server). Padanan dan pratinjau tetap bisa disiapkan.</>}
          </div>
          {!nRef && <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> Daftar ruang ASPAK belum dimuat. Tekan &quot;Baca ulang ASPAK&quot; di halaman Rekonsiliasi sekali dulu.</p>}
          <form action={HAL} className="flex flex-wrap items-center gap-2">
            <select name="ruang" defaultValue={ruangId ?? ""} className={cn(inp, "w-[28rem] max-w-full")} aria-label="Ruangan STARS">
              <option value="">— Pilih ruangan STARS —</option>
              {ruangan.map((r) => <option key={r.id} value={r.id}>{sudahPeta.has(r.id) ? "✓ " : ""}{r.unitKerja.nama} · {r.nama} ({jumlahRuang.get(r.id)} alat)</option>)}
            </select>
            <Button size="sm" variant="outline">Buka</Button>
            <span className="text-xs text-muted-foreground">{ruangan.length} ruangan berisi alat aktif yang belum ada di ASPAK · ✓ = sudah dipadankan{tanpaRuang ? ` · ${tanpaRuang} alat belum punya ruangan di STARS (isi dulu di data alat)` : ""}.</span>
          </form>
        </CardContent>
      </Card>
      {ini && <Ruang ruang={ini} sp={sp} bolehUbah={bolehUbah} tulis={tulis} batas={batas} terpasang={terpasang} />}
      <Log ruangId={ruangId} />
    </div>
  );
}

async function Ruang({ ruang, sp, bolehUbah, tulis, batas, terpasang }: { ruang: { id: number; nama: string; unitKerja: { nama: string } }; sp: SP; bolehUbah: boolean; tulis: boolean; batas: number; terpasang: Set<number> }) {
  const [peta, saran, refs] = await Promise.all([
    prisma.aspakPetaRuang.findUnique({ where: { ruanganId: ruang.id } }),
    saranRuang(ruang.id, ruang.nama),
    prisma.aspakRuangRef.findMany({ orderBy: [{ kelompok: "asc" }, { pelayanan: "asc" }, { nama: "asc" }] }),
  ]);
  const refMap = new Map(refs.map((r) => [r.idKategori, r]));
  const pelayanan = [...new Set(refs.map((r) => `${r.kelompok ?? ""} › ${r.pelayanan ?? ""}`))];
  const alatId = (await prisma.alat.findMany({ where: { aktif: true, ruanganId: ruang.id, id: { notIn: [...terpasang] } }, select: { id: true } })).map((a) => a.id);
  const rencana = await rencanaKirim(alatId);
  const kode = [...new Set(rencana.map((r) => r.alat.kodeAspak).filter((x): x is string => !!x))];
  const [saranJ, dikenal] = await Promise.all([saranJenis(kode), jenisDikenal()]);
  const siap = rencana.filter((r) => !r.masalah.length).length;
  const kembali = `${HAL}?ruang=${ruang.id}`;
  const pilih = (Array.isArray(sp.pilih) ? sp.pilih : sp.pilih ? [sp.pilih] : []).map(Number).filter(Boolean);
  const produkSemua = angka(satu(sp.produkSemua)), dayaSemua = angka(satu(sp.dayaSemua));

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Padanan ruang: {ruang.unitKerja.nama} · {ruang.nama}</CardTitle>
          <CardDescription>Ke ruang ASPAK mana alat di ruangan STARS ini dicatat. {saran.length ? <>Saran: {saran.slice(0, 3).map((x) => `${refMap.get(x.idKategori)?.nama ?? x.idKategori} (${x.bukti})`).join("; ")}.</> : "Belum ada saran dari pasangan alat."}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2">
          {peta && <p className="text-sm">Sekarang: <strong>{refMap.get(peta.idKategori)?.nama ?? `ruang ${peta.idKategori}`}</strong> <span className="text-xs text-muted-foreground">({refMap.get(peta.idKategori)?.pelayanan}{peta.idRuangan ? ` · unit ruang ${peta.idRuangan}` : ""}{refMap.get(peta.idKategori)?.aktif === false ? " · BELUM AKTIF di ASPAK" : ""}) · ditetapkan {peta.oleh ?? "—"}</span></p>}
          {bolehUbah && refs.length > 0 && (
            <div className="flex flex-wrap items-end gap-2">
              <form action={simpanPetaRuang} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="ruanganId" value={ruang.id} /><input type="hidden" name="kembali" value={kembali} />
                <select name="idKategori" required defaultValue={peta?.idKategori ?? saran[0]?.idKategori ?? ""} className={cn(inp, "w-[30rem] max-w-full")} aria-label="Ruang ASPAK">
                  <option value="">— Pilih ruang ASPAK —</option>
                  {pelayanan.map((p) => (
                    <optgroup key={p} label={p}>
                      {refs.filter((r) => `${r.kelompok ?? ""} › ${r.pelayanan ?? ""}` === p).map((r) => <option key={r.idKategori} value={r.idKategori}>{r.nama}{r.aktif ? "" : " (belum aktif di ASPAK)"}</option>)}
                    </optgroup>
                  ))}
                </select>
                <input name="idRuangan" defaultValue={peta?.idRuangan ?? ""} placeholder="Unit ruang (opsional)" className={cn(inp, "w-44")} aria-label="Id unit ruang ASPAK (opsional)" title="Isi hanya bila ruang ASPAK itu punya lebih dari satu unit ruang (idroom)." />
                <Button size="sm" variant="teal">Simpan padanan</Button>
              </form>
              {peta && <form action={hapusPetaRuang}><input type="hidden" name="ruanganId" value={ruang.id} /><input type="hidden" name="kembali" value={kembali} /><Button size="sm" variant="outline">Hapus</Button></form>}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Alat yang belum ada di ASPAK ({rencana.length}) · siap {siap}</CardTitle>
          <CardDescription>
            Jenis alat ASPAK ditetapkan per <em>kode ASPAK STARS</em> (berlaku untuk semua alat berkode sama). Produk dan sumber daya listrik belum ada di STARS — pilih per alat atau isi &quot;semua&quot;.
            Keterangan di ASPAK diisi &quot;STARS &lt;kode alat&gt;&quot; sebagai penanda asal data.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <datalist id="jenis-aspak">{dikenal.map((j) => <option key={j.idAlat} value={`${j.idAlat} — ${j.nama}`} />)}</datalist>
          <form id="fpilih" action={HAL} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="ruang" value={ruang.id} /><input type="hidden" name="pratinjau" value="1" />
            <select name="produkSemua" defaultValue={produkSemua ?? ""} className={cn(inp, "w-48")} aria-label="Produk untuk semua"><option value="">Produk: per alat</option>{Object.entries(PRODUK_ASPAK).map(([k, v]) => <option key={k} value={k}>Semua: {v}</option>)}</select>
            <select name="dayaSemua" defaultValue={dayaSemua ?? ""} className={cn(inp, "w-52")} aria-label="Sumber daya untuk semua"><option value="">Daya: per alat</option>{Object.entries(DAYA_ASPAK).map(([k, v]) => <option key={k} value={k}>Semua: {v}</option>)}</select>
            <Button size="sm" variant="teal">Pratinjau yang dicentang (maks {batas})</Button>
          </form>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2" /><th className="p-2">Alat STARS</th><th className="p-2">Jenis alat ASPAK</th><th className="p-2">Kesiapan</th><th className="p-2">Produk</th><th className="p-2">Daya</th></tr></thead>
              <tbody>
                {rencana.map((r) => {
                  const a = r.alat, sj = a.kodeAspak ? saranJ.get(a.kodeAspak) ?? [] : [];
                  return (
                    <tr key={a.id} className="border-b align-top">
                      <td className="p-2"><input type="checkbox" name="pilih" value={a.id} form="fpilih" defaultChecked={pilih.includes(a.id)} disabled={!!r.masalah.length} aria-label={`Pilih ${a.kode}`} className="size-4" /></td>
                      <td className="p-2"><p className="font-medium"><Link href={`/alat?kode=${encodeURIComponent(a.kode)}`} className="font-mono underline underline-offset-2">{a.kode}</Link> {a.nama}</p><p className="text-xs text-muted-foreground">SN {a.nomorSeri || "—"} · {[a.merek, a.model].filter(Boolean).join(" / ") || "—"} · {a.tahunPerolehan ?? "—"} · {rp(a.hargaPerolehan)} · {a.pendanaan || "dana ?"} · {a.kondisi}</p></td>
                      <td className="p-2 text-xs">
                        {!a.kodeAspak ? <span className="text-amber-700">kode ASPAK STARS kosong</span> : r.jenis ? (
                          <div className="flex flex-wrap items-center gap-1"><span><strong>{r.jenis.idAlat}</strong> {r.jenis.namaAlat}</span><span className="text-muted-foreground">(kode {a.kodeAspak})</span>
                            {bolehUbah && <form action={hapusPetaJenis}><input type="hidden" name="kodeAspak" value={a.kodeAspak} /><input type="hidden" name="kembali" value={kembali} /><button className="text-xs text-muted-foreground underline">ubah</button></form>}
                          </div>
                        ) : bolehUbah ? (
                          <form action={simpanPetaJenis} className="flex gap-1">
                            <input type="hidden" name="kodeAspak" value={a.kodeAspak} /><input type="hidden" name="kembali" value={kembali} />
                            <input name="jenis" list="jenis-aspak" required defaultValue={sj[0] ? `${sj[0].idAlat} — ${sj[0].nama}` : ""} placeholder="id — nama alat ASPAK" className={cn(inp, "h-8 w-64 text-xs")} aria-label={`Jenis alat ASPAK untuk kode ${a.kodeAspak}`} />
                            <Button size="sm" variant="outline">Tetapkan</Button>
                          </form>
                        ) : "—"}
                        {!r.jenis && sj.length > 0 && <p className="mt-1 text-muted-foreground">Saran dari pasangan: {sj.slice(0, 3).map((x) => `${x.idAlat} ${x.nama} (${x.bukti})`).join("; ")}{sj.length > 1 ? " — periksa, sarannya lebih dari satu" : ""}</p>}
                      </td>
                      <td className="p-2 text-xs">{r.masalah.length ? <ul className="grid gap-0.5 text-amber-800">{r.masalah.map((m) => <li key={m}>• {m}</li>)}</ul> : <span className="font-medium text-emerald-700">siap</span>}</td>
                      <td className="p-2"><select name={`produk_${a.id}`} form="fpilih" defaultValue={satu(sp[`produk_${a.id}`]) ?? ""} className={cn(inp, "h-8 w-36 text-xs")} aria-label={`Produk ${a.kode}`}><option value="">—</option>{Object.entries(PRODUK_ASPAK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                      <td className="p-2"><select name={`daya_${a.id}`} form="fpilih" defaultValue={satu(sp[`daya_${a.id}`]) ?? ""} className={cn(inp, "h-8 w-36 text-xs")} aria-label={`Daya ${a.kode}`}><option value="">—</option>{Object.entries(DAYA_ASPAK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {satu(sp.pratinjau) === "1" && <Pratinjau ruangId={ruang.id} pilih={pilih} sp={sp} produkSemua={produkSemua} dayaSemua={dayaSemua} tulis={tulis && bolehUbah} batas={batas} />}
    </>
  );
}

async function Pratinjau({ ruangId, pilih, sp, produkSemua, dayaSemua, tulis, batas }: { ruangId: number; pilih: number[]; sp: SP; produkSemua: number | null; dayaSemua: number | null; tulis: boolean; batas: number }) {
  const pilihan = new Map<number, Pilihan>(pilih.map((id) => [id, { produk: angka(satu(sp[`produk_${id}`])) ?? produkSemua, daya: angka(satu(sp[`daya_${id}`])) ?? dayaSemua }]));
  const rencana: Rencana[] = await rencanaKirim(pilih, pilihan);
  const bermasalah = rencana.filter((r) => r.masalah.length).length;
  const lebih = rencana.length > batas;
  const bisa = tulis && rencana.length > 0 && !bermasalah && !lebih;
  return (
    <Card className="border-teal-300">
      <CardHeader>
        <CardTitle className="text-base">Pratinjau kiriman ({rencana.length} alat)</CardTitle>
        <CardDescription>Inilah yang akan diisikan ke form &quot;Tambah alat&quot; ASPAK. Unit ruang dan kode KFA dibaca dari ASPAK saat kirim. Nomor seri yang ternyata sudah ada di ruang itu dilewati.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {!rencana.length && <p className="text-sm text-muted-foreground">Belum ada alat yang dicentang.</p>}
        {rencana.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-xs">
              <thead><tr className="border-b text-left text-muted-foreground">{["Alat STARS", "Ruang ASPAK", "Jenis ASPAK", "No. seri", "Merk / Tipe", "Tahun", "Kondisi", "Dana", "Harga", "Distributor", "Produk", "Daya", "Keterangan", "Masalah"].map((h) => <th key={h} className="p-1.5">{h}</th>)}</tr></thead>
              <tbody>
                {rencana.map((r) => {
                  const a = r.alat, k = kodeKondisi(a.kondisi, a.statusOperasi), d = kodePendanaan(a.pendanaan);
                  return (
                    <tr key={a.id} className={cn("border-b align-top", r.masalah.length && "bg-amber-50")}>
                      <td className="p-1.5 font-mono">{a.kode}</td>
                      <td className="p-1.5">{r.ruang ? `${r.ruang.nama} (${r.ruang.idKategori}${r.ruang.idRuangan ? `/${r.ruang.idRuangan}` : ""})` : "—"}</td>
                      <td className="p-1.5">{r.jenis ? `${r.jenis.idAlat} ${r.jenis.namaAlat}` : "—"}</td>
                      <td className="p-1.5">{a.nomorSeri}</td>
                      <td className="p-1.5">{a.merek} / {a.model}</td>
                      <td className="p-1.5">{a.tahunPerolehan}</td>
                      <td className="p-1.5">{k != null ? KONDISI_ASPAK[k] : "—"}</td>
                      <td className="p-1.5">{d != null ? PENDANAAN_ASPAK[d] : "—"}</td>
                      <td className="p-1.5 tabular-nums">{rp(a.hargaPerolehan)}</td>
                      <td className="p-1.5">{a.distributor && !/^tidak diketahui$/i.test(a.distributor) ? a.distributor : "(kosong)"}</td>
                      <td className="p-1.5">{r.pilihan?.produk != null ? PRODUK_ASPAK[r.pilihan.produk] : "—"}</td>
                      <td className="p-1.5">{r.pilihan?.daya != null ? DAYA_ASPAK[r.pilihan.daya] : "—"}</td>
                      <td className="p-1.5 font-mono">STARS {a.kode}</td>
                      <td className="p-1.5 text-amber-800">{r.masalah.join("; ")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {lebih && <p className="text-sm text-red-700">Terlalu banyak: maksimal {batas} alat per batch (ASPAK_BATCH_MAKS).</p>}
        {bermasalah > 0 && <p className="text-sm text-amber-800">{bermasalah} alat masih bermasalah — lengkapi dulu (produk/daya, padanan, data alat).</p>}
        <form action={kirimAspak} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="ruang" value={ruangId} /><input type="hidden" name="kembali" value={`${HAL}?ruang=${ruangId}`} />
          {rencana.map((r) => (
            <span key={r.alat.id} hidden>
              <input type="hidden" name="pilih" value={r.alat.id} />
              <input type="hidden" name={`produk_${r.alat.id}`} value={r.pilihan?.produk ?? ""} />
              <input type="hidden" name={`daya_${r.alat.id}`} value={r.pilihan?.daya ?? ""} />
            </span>
          ))}
          <Button variant="teal" disabled={!bisa}><Send className="size-4" /> Kirim {rencana.length} alat ke ASPAK</Button>
          <span className="text-xs text-muted-foreground">{tulis ? "Sekali tekan = satu batch. Jangan tekan dua kali; tunggu hasilnya (±4 detik per alat)." : "Penulisan ASPAK nonaktif — tombol terkunci."}</span>
        </form>
      </CardContent>
    </Card>
  );
}

async function Log({ ruangId }: { ruangId: number | null }) {
  const alatRuang = ruangId ? (await prisma.alat.findMany({ where: { ruanganId: ruangId }, select: { id: true } })).map((a) => a.id) : null;
  const log = await prisma.aspakKirim.findMany({ where: alatRuang ? { alatId: { in: alatRuang } } : {}, orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Log kiriman ke ASPAK{ruangId ? " (ruangan ini)" : ""}</CardTitle><CardDescription>50 terakhir. Isian lengkap tiap kiriman tersimpan (tanpa akun ASPAK).</CardDescription></CardHeader>
      <CardContent>
        {!log.length ? <p className="text-sm text-muted-foreground">Belum ada kiriman.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-xs">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="p-1.5">Waktu</th><th className="p-1.5">Status</th><th className="p-1.5">Alat</th><th className="p-1.5">Ruang/Jenis ASPAK</th><th className="p-1.5">Pesan</th><th className="p-1.5">Oleh</th></tr></thead>
              <tbody>
                {log.map((l) => (
                  <tr key={l.id} className="border-b align-top">
                    <td className="p-1.5 whitespace-nowrap">{waktu(l.createdAt)}</td>
                    <td className="p-1.5"><span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", WARNA[l.status])}>{l.status}</span></td>
                    <td className="p-1.5 font-mono">{l.kodeAlat}<span className="block font-sans text-muted-foreground">SN {l.nomorSeri ?? "—"}</span></td>
                    <td className="p-1.5">{l.idKategori}{l.idRuangan ? `/${l.idRuangan}` : ""} · alat {l.idAlat}</td>
                    <td className="p-1.5">{l.pesan}</td>
                    <td className="p-1.5">{l.oleh}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
