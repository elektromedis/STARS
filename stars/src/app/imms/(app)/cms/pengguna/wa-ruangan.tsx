"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { tampilWa } from "@/lib/wa";
import { SUMBER_WA, type PengaturanWaRuangan, type RingkasWaUnit } from "@/lib/wa-ruangan-jenis";
import { simpanWaRuanganCms, type HasilPengguna } from "./actions";

/** Tab "WhatsApp ruangan": nomor mana yang dibuka tombol WhatsApp di Lapor Kerusakan, dan ruangan mana yang belum punya nomor. */
export function TabWaRuangan({ awal, ringkas, jalankan, sibuk }: { awal: PengaturanWaRuangan; ringkas: RingkasWaUnit[]; jalankan: (f: () => Promise<HasilPengguna>) => void; sibuk: boolean }) {
  const [sumber, setSumber] = useState(awal.sumber);
  const [unit, setUnit] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(awal.unit).map(([k, v]) => [k, tampilWa(v)])));
  const [jaga, setJaga] = useState(awal.jaga ? tampilWa(awal.jaga) : "");
  const punya = (u: RingkasWaUnit) => (sumber === "kepala" ? u.kepala.some((k) => k.adaNomor) : sumber === "ruangan" ? Boolean(unit[u.id]?.trim()) : sumber === "jaga" ? Boolean(jaga.trim()) : false);
  const alat = (daftar: RingkasWaUnit[]) => daftar.reduce((n, u) => n + u.alat, 0);
  const ada = ringkas.filter(punya), kosong = ringkas.filter((u) => !punya(u));
  return (
    <section className="kaca panel space-y-4">
      <h3 className="text-[14px] font-semibold">WhatsApp ruangan</h3>
      <p className="redup text-[13px]">Pelapor tanpa akun melihat tombol WhatsApp ke ruangan tempat alat tercatat. Pilih nomor yang dipakai.</p>
      <p className="text-[13px]" style={{ color: "var(--kuning)" }}>Siapa pun yang memindai QR alat bisa melihat nomor ini begitu WhatsApp terbuka. Minta persetujuan pemilik nomor dulu.</p>
      <fieldset className="grid gap-2"><legend className="sr-only">Nomor yang dipakai</legend>
        {SUMBER_WA.map((s) => (
          <label key={s.kode} className="flex items-start gap-2 text-[13px]"><input type="radio" name="sumber-wa" className="mt-1" value={s.kode} checked={sumber === s.kode} onChange={() => setSumber(s.kode)} /><span><b>{s.label}</b><span className="redup block">{s.ket}</span></span></label>
        ))}
      </fieldset>
      {sumber === "jaga" && <label className="cms-baris max-w-sm"><span>Nomor jaga</span><input className="isian" type="tel" inputMode="tel" maxLength={24} value={jaga} onChange={(e) => setJaga(e.target.value)} placeholder="0812xxxxxxx" /></label>}
      {sumber !== "mati" && <p className="text-[13px]" role="status"><b>{ada.length} ruangan ({alat(ada)} alat)</b> punya nomor. <b>{kosong.length} ruangan ({alat(kosong)} alat)</b> belum; di sana pelapor diminta menemui petugas.</p>}
      {(sumber === "kepala" || sumber === "ruangan") && (
        <div className="overflow-x-auto"><table className="cms-tabel-menu">
          <thead><tr><th>Ruangan</th><th>Alat aktif</th><th>{sumber === "kepala" ? "Kepala atau penanggung jawab" : "Nomor ruangan"}</th></tr></thead>
          <tbody>{ringkas.map((u) => (
            <tr key={u.id}><td className="font-semibold">{u.nama}</td><td>{u.alat}</td>
              <td>{sumber === "ruangan"
                ? <input className="isian" type="tel" inputMode="tel" maxLength={24} value={unit[u.id] ?? ""} onChange={(e) => setUnit((x) => ({ ...x, [u.id]: e.target.value }))} placeholder="0812xxxxxxx" aria-label={`Nomor ruangan ${u.nama}`} />
                : u.kepala.length ? u.kepala.map((k) => <div key={k.nama}>{k.nama}: {k.adaNomor ? "ada nomor" : "belum ada nomor"}</div>) : <span className="redup">Belum ada akunnya</span>}</td></tr>
          ))}</tbody></table></div>
      )}
      {sumber === "kepala" && <p className="redup2 text-[12px]">Nomor kepala ruangan diisi di tab Pengguna: buka namanya, lalu isi Nomor telepon di Biodata.</p>}
      <button type="button" className="kapsul utama" disabled={sibuk} onClick={() => jalankan(() => simpanWaRuanganCms({ sumber, unit, jaga }))}><Save size={15} /> Simpan</button>
    </section>
  );
}
