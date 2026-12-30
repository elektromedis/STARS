"use client";
import { useState } from "react";
import { FormAksi } from "./form-aksi";
import { kesimpulanInspeksi, NAMA_UKUR, nilaiUkur, putuskanBaris, type BarisUkur } from "@/lib/batas-ukur";

type Isi = { kunci: number; kelompok: BarisUkur["kelompok"]; parameter: string; kriteria: string; ukur: string; pilihan: string };
const WARNA = { pass: "var(--hijau)", fail: "var(--merah)" } as const;

/** Lembar inspeksi (naskah F05): hasil ukur dibandingkan otomatis dengan batasnya, kesimpulan laik/tidak laik langsung terlihat. */
export function LembarInspeksi({ id, aksi, template, batas }: { id: number; aksi: (f: FormData) => Promise<{ error?: string } | undefined>; template: string | null; batas: { parameter: string; kriteria: string }[] }) {
  const [baris, setBaris] = useState<Isi[]>(batas.map((b, i) => ({ kunci: i, kelompok: "listrik", ...b, ukur: "", pilihan: "" })));
  const [d, setD] = useState({ keberadaan: "Ada", kondisi: "Baik", unjukKerja: "Sesuai", masalah: "Tidak ada" });
  const [ubah, setUbah] = useState("");
  const ada = d.keberadaan === "Ada";
  const ganti = (k: number, x: Partial<Isi>) => setBaris((b) => b.map((y) => (y.kunci === k ? { ...y, ...x } : y)));
  const tambah = () => setBaris((b) => [...b, { kunci: Math.max(0, ...b.map((y) => y.kunci)) + 1, kelompok: "kinerja", parameter: "", kriteria: "", ukur: "", pilihan: "" }]);
  const putus = baris.map((b) => putuskanBaris(b));
  const kinerjaGagal = baris.some((b, i) => b.kelompok === "kinerja" && putus[i].hasil === "fail");
  const listrik = baris.map((b, i) => (b.kelompok === "listrik" ? putus[i].hasil : "")).filter(Boolean);
  const keselamatan = !listrik.length ? "Tidak diuji" : listrik.includes("fail") ? "Tidak lolos" : "Lolos";
  const unjukKerja = kinerjaGagal ? "Tidak sesuai" : d.unjukKerja;
  const k = kesimpulanInspeksi({ keberadaan: d.keberadaan, masalahAlat: d.masalah === "Alat", unjukKerja, keselamatan, ukur: putus });
  const pil = (nama: keyof typeof d, opsi: string[]) => (
    <div className="flex flex-wrap gap-3 text-[13px]">{opsi.map((o) => <label key={o} className="flex items-center gap-1.5"><input type="radio" name={nama} value={o} checked={d[nama] === o} onChange={() => { setD({ ...d, [nama]: o }); setUbah(""); }} /> {o}</label>)}</div>
  );
  const tabel = (kelompok: Isi["kelompok"]) => baris.filter((b) => b.kelompok === kelompok).length > 0 && (
    <div className="overflow-x-auto"><table className="tabel"><thead><tr><th>Parameter</th><th>Batas</th><th>Hasil ukur</th><th>Putusan</th></tr></thead>
      <tbody>{baris.map((b, i) => {
        if (b.kelompok !== kelompok) return null;
        const p = nilaiUkur(b.ukur, b.kriteria), nama = NAMA_UKUR[b.parameter] ?? b.parameter;
        return (
          <tr key={b.kunci}>
            <td>
              <input type="hidden" name={`u_kel_${i}`} value={b.kelompok} />
              {kelompok === "listrik" ? <><input type="hidden" name={`u_par_${i}`} value={b.parameter} />{nama}{nama !== b.parameter && <div className="redup2 text-[11px]">{b.parameter}</div>}</>
                : <input name={`u_par_${i}`} className="isian min-w-[150px]" aria-label="Parameter uji kinerja" placeholder="mis. Laju aliran 50 mL/jam" value={b.parameter} onChange={(e) => ganti(b.kunci, { parameter: e.target.value })} />}
            </td>
            <td className="whitespace-nowrap">{kelompok === "listrik" ? <><input type="hidden" name={`u_kri_${i}`} value={b.kriteria} />{b.kriteria}</> : <input name={`u_kri_${i}`} className="isian min-w-[110px]" aria-label="Batas" placeholder="mis. 47,5–52,5" value={b.kriteria} onChange={(e) => ganti(b.kunci, { kriteria: e.target.value, pilihan: "" })} />}</td>
            <td><input name={`u_ukur_${i}`} className="isian min-w-[90px]" inputMode="decimal" aria-label={`Hasil ukur ${nama || "uji kinerja"}`} placeholder="belum diukur" value={b.ukur} onChange={(e) => ganti(b.kunci, { ukur: e.target.value, pilihan: "" })} /></td>
            <td className="whitespace-nowrap font-semibold">
              {p == null ? <span className="redup2 font-normal">—</span> : p === "periksa" ? (
                <select name={`u_pilih_${i}`} required value={b.pilihan} onChange={(e) => ganti(b.kunci, { pilihan: e.target.value })} aria-label={`Putusan ${nama}`} className="!w-auto"><option value="" disabled>Tetapkan…</option><option value="pass">Lolos</option><option value="fail">Gagal</option></select>
              ) : <span style={{ color: WARNA[p === "lolos" ? "pass" : "fail"] }}>{p === "lolos" ? "Lolos" : "Di luar batas"}</span>}
            </td>
          </tr>
        );
      })}</tbody></table></div>
  );
  const nada = k.laik == null ? "var(--kuning)" : k.laik ? "var(--hijau)" : "var(--merah)";
  return (
    <FormAksi aksi={aksi} sukses="Hasil inspeksi tersimpan." className="grid gap-4 md:grid-cols-2" aria-label="Formulir inspeksi">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="template" value={template ?? ""} />
      <div><span className="lbl">1. Keberadaan alat</span>{pil("keberadaan", ["Ada", "Tidak ada"])}</div>
      {ada && <>
        <div><span className="lbl">2. Kondisi fisik</span>{pil("kondisi", ["Baik", "Bermasalah"])}</div>
        <div className="md:col-span-2"><label className="lbl" htmlFor="kelengkapan">Kelengkapan aksesoris</label><input id="kelengkapan" name="kelengkapan" className="isian" placeholder="Lengkap / sebutkan yang kurang atau rusak" /></div>
        <div className="space-y-1.5 md:col-span-2"><span className="lbl">3. Uji keamanan listrik (ESA): {keselamatan.toLowerCase()}</span>{tabel("listrik")}
          <p className="redup2 text-[11px]">Kosongkan parameter yang tidak diukur. Batas {template ? `dari templat “${template}”` : "baku"} (Pedoman Kemenkes 2021). Arus bocor lead 100–500 µA lolos hanya untuk alat tanpa pembumian, jadi teknisi yang menetapkan.</p></div>
        <div className="space-y-1.5 md:col-span-2"><span className="lbl">4. Uji unjuk kerja</span>{tabel("kinerja")}
          <button type="button" className="kapsul" onClick={tambah} disabled={baris.length >= 40}>+ Tambah hasil ukur kinerja</button>
          {kinerjaGagal ? <p className="text-[13px]">Tidak sesuai: ada hasil di luar batas.<input type="hidden" name="unjukKerja" value="Tidak sesuai" /></p> : pil("unjukKerja", ["Sesuai", "Tidak sesuai", "Tidak diuji"])}</div>
        <div><label className="lbl" htmlFor="alatUkur">Alat ukur / simulator</label><input id="alatUkur" name="alatUkur" className="isian" placeholder="ESA, simulator, alat ukur standar" /></div>
        <div><span className="lbl">Masalah ditemukan?</span>{pil("masalah", ["Tidak ada", "Aksesoris", "Alat"])}</div>
      </>}
      <div className="md:col-span-2"><label className="lbl" htmlFor="catatan">Catatan</label><textarea id="catatan" name="catatan" rows={2} /></div>
      <div className="rounded-2xl p-3 text-[13px] md:col-span-2" style={{ background: "var(--kaca-kuat)", border: `1px solid ${nada}` }} aria-live="polite">
        <b style={{ color: nada }}>{k.laik == null ? "Alat tidak ditemukan" : k.laik ? "Kesimpulan: laik pakai" : "Kesimpulan: tidak laik"}</b>{k.sebab.length > 0 && k.laik === false && <span> — {k.sebab.join(", ").toLowerCase()}.</span>}
        {k.laik === false && !ubah && <span className="redup"> Laporan kerusakan dibuat otomatis saat disimpan.</span>}
        {k.laik != null && (
          <details className="mt-1.5" open={Boolean(ubah)}><summary className="tautan cursor-pointer">Kesimpulan ini tidak tepat?</summary>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              <label className="flex items-center gap-1.5"><input type="checkbox" name="ubahKesimpulan" value={k.laik ? "Tidak laik" : "Laik"} checked={Boolean(ubah)} onChange={(e) => setUbah(e.target.checked ? "1" : "")} /> Ubah menjadi {k.laik ? "tidak laik" : "laik"}</label>
              {ubah && <input name="alasanUbah" required minLength={10} className="isian" placeholder="Alasan (wajib, tercatat di jejak audit)" aria-label="Alasan mengubah kesimpulan" />}
            </div></details>
        )}
      </div>
      <div className="md:col-span-2"><button className="kapsul utama">Simpan hasil inspeksi</button><span className="redup2 ml-2 text-[11px]">Tidak laik → laporan kerusakan otomatis; masalah aksesoris → laporan kondisi aksesoris.</span></div>
    </FormAksi>
  );
}
