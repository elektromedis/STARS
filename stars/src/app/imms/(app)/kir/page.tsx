import { sesiImms } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { Cari, Kosong, Tabel } from "@/components/imms/ui";

/** Kartu inventaris ruangan & label QR per ruangan (naskah F01 & F07). Pengguna ruangan hanya melihat unitnya. */
export default async function Kir({ searchParams }: { searchParams: Promise<{ q?: string; unit?: string }> }) {
  const s = await sesiImms();
  const sp = await searchParams, q = (sp.q ?? "").trim(), kunci = s.user.peran === "Viewer" ? s.user.unitKerjaId ?? null : null;
  const unitId = kunci ?? (Number(sp.unit) || null), baca = s.user.peran === "Dosen" || s.user.peran === "Tamu";
  const [ruangan, unit] = await Promise.all([
    prisma.ruangan.findMany({ where: { ...(unitId ? { unitKerjaId: unitId } : {}), ...(q ? { nama: { contains: q } } : {}), alat: { some: { aktif: true } } }, orderBy: [{ unitKerja: { urut: "asc" } }, { nama: "asc" }], select: { id: true, nama: true, gedung: true, kepala: true, unitKerja: { select: { nama: true } }, _count: { select: { alat: { where: { aktif: true } } } } } }),
    prisma.unitKerja.findMany({ orderBy: { urut: "asc" }, select: { id: true, nama: true } }),
  ]);
  const th = new Date().getFullYear();
  return (
    <div className="space-y-4">
      <p className="redup text-[13px]">Kartu inventaris ruangan (KIR) memuat semua alat aktif di satu ruangan, dalam PDF berformat Permendagri 47/2021.</p>
      <Cari q={q} placeholder="Cari ruangan…">{!kunci && <select name="unit" defaultValue={sp.unit ?? ""} className="!w-auto" aria-label="Unit kerja"><option value="">Semua unit</option>{unit.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select>}</Cari>
      {ruangan.length === 0 ? <div className="kaca panel"><Kosong>Tidak ada ruangan yang cocok.</Kosong></div> : (
        <Tabel><thead><tr><th>Ruangan</th><th>Unit kerja</th><th>Penanggung jawab</th><th>Alat aktif</th><th>Berkas</th></tr></thead>
          <tbody>{ruangan.map((r) => (
            <tr key={r.id}><td>{r.nama}{r.gedung && <span className="redup2 text-[11px]"> · {r.gedung}</span>}</td><td className="redup">{r.unitKerja.nama}</td><td className="redup">{r.kepala ?? "—"}</td><td>{r._count.alat}</td>
              <td>{baca ? "—" : <div className="flex flex-wrap gap-1.5"><a className="kapsul !h-7" href={`/api/admin/kir/${r.id}?tahun=${th}`} target="_blank" rel="noopener">KIR {th}</a><a className="kapsul !h-7" href={`/api/admin/alat/label?ruangan=${r.id}`} target="_blank" rel="noopener">Label QR</a></div>}</td></tr>
          ))}</tbody></Tabel>
      )}
    </div>
  );
}
