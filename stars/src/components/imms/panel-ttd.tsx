import { prisma } from "@/lib/prisma";
import { cukup } from "@/lib/peran";
import { bolehTtdPj } from "@/lib/emas-ttd";
import { NIP_KETIK } from "@/lib/nip";
import { ttdPenanggungJawabEmas, ttdTeknisiEmas } from "@/app/imms/actions-ttd";
import { FormAksi } from "@/components/imms/form-aksi";

const waktu = (d: Date) => d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ":") + " WIB";

/**
 * Panel tanda tangan Laporan Kerusakan di EMAS: status 3 penanda tangan, tombol tanda tangan QR
 * untuk teknisi pelaksana & penanggung jawab ruangan, dan unduh PDF.
 */
export async function PanelTtd({ nomor, pengguna }: { nomor: string; pengguna: { id?: string | null; peran: string; nama?: string | null; unitKerjaId?: number | null } | null | undefined }) {
  const wr = await prisma.permintaanKerja.findUnique({ where: { nomor }, select: { nomor: true, pelapor: true, ttdPelapor: true, createdAt: true, unitKerjaId: true, alat: { select: { unitKerjaId: true, penanggungJawab: true } }, perintah: { select: { status: true, tindakan: true } } } });
  if (!wr) return null;
  const tt = await prisma.tandaTangan.findMany({ where: { nomor } });
  const teknisi = tt.find((t) => t.peran === "Teknisi"), pj = tt.find((t) => t.peran === "KepalaRuangan"), serah = tt.find((t) => t.peran === "Pelapor") ?? tt.find((t) => t.peran === "PelaporLapor");
  const jumlah = [wr.ttdPelapor || serah, teknisi, pj].filter(Boolean).length;
  const peran = pengguna?.peran ?? "";
  const baca = !pengguna || peran === "Tamu" || peran === "Dosen";
  const unit = wr.unitKerjaId ?? wr.alat?.unitKerjaId ?? null;
  const bolehTeknisi = !baca && cukup(peran, "Operator") && !teknisi && wr.perintah?.status === "Selesai" && !!wr.perintah.tindakan?.trim();
  const bolehPj = !baca && !pj && !!teknisi && (await bolehTtdPj(pengguna, unit));
  const sudah = (t: { nama: string; identitas: string | null; waktu: Date }) => <span>✓ <b>{t.nama}</b>{t.identitas && !/[@•]/.test(t.identitas) ? ` · ${t.identitas}` : ""} · {waktu(t.waktu)} <span className="redup2">(QR)</span></span>;
  const pdf = `/api/lapor/${encodeURIComponent(nomor)}/pdf`;

  return (
    <section className="kaca panel space-y-3" aria-label="Tanda tangan laporan">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="!mb-0">Tanda tangan ({jumlah} dari 3)</h2>
        <span className="ml-auto flex gap-2">
          <a className="kapsul" href={pdf} target="_blank" rel="noopener">Buka PDF</a>
          <a className="kapsul" href={`${pdf}?unduh=1`} download={`Laporan-Kerusakan-${nomor}-EMAS.pdf`}>Unduh PDF</a>
        </span>
      </div>
      <ol className="space-y-2 text-[13px]">
        <li><b>1. Pelapor</b> — {wr.ttdPelapor ? <span>✓ coretan {wr.pelapor}, digores saat melapor ({waktu(wr.createdAt)})</span> : serah ? sudah(serah) : <span className="redup">belum ada coretan; bisa ditandatangani basah di PDF</span>}</li>
        <li><b>2. Teknisi pelaksana</b> — {teknisi ? sudah(teknisi) : bolehTeknisi ? null : <span className="redup">{wr.perintah?.status === "Selesai" ? "menunggu tanda tangan teknisi" : "menunggu perbaikan selesai"}</span>}
          {bolehTeknisi && (
            <FormAksi aksi={ttdTeknisiEmas} sukses="Tanda tangan tersimpan." className="cetak-sembunyi mt-2 flex flex-wrap items-end gap-2">
              <input type="hidden" name="nomor" value={nomor} />
              <div className="min-w-[180px] flex-1"><label className="lbl" htmlFor="ttd-tek-nama">Nama</label><input id="ttd-tek-nama" name="nama" className="isian" maxLength={120} defaultValue={pengguna?.nama ?? ""} required /></div>
              <div className="w-44"><label className="lbl" htmlFor="ttd-tek-nip">NIP (opsional)</label><input id="ttd-tek-nip" name="nip" className="isian" inputMode="numeric" maxLength={NIP_KETIK} /></div>
              <button className="kapsul utama">Tandatangani (QR)</button>
            </FormAksi>
          )}
        </li>
        <li><b>3. Penanggung jawab alat / ruangan</b> — {pj ? sudah(pj) : bolehPj ? null : <span className="redup">{teknisi ? "menunggu persetujuan pengguna ruangan" : "ditandatangani setelah teknisi"}</span>}
          {bolehPj && (
            <FormAksi aksi={ttdPenanggungJawabEmas} sukses="Tanda tangan tersimpan." className="cetak-sembunyi mt-2 grid gap-2 sm:grid-cols-[1fr_12rem_10rem_auto] sm:items-end">
              <input type="hidden" name="nomor" value={nomor} />
              <div><label className="lbl" htmlFor="ttd-pj-nama">Nama lengkap</label><input id="ttd-pj-nama" name="nama" className="isian" minLength={3} maxLength={120} defaultValue={wr.alat?.penanggungJawab ?? ""} required /></div>
              <div><label className="lbl" htmlFor="ttd-pj-jabatan">Jabatan</label><input id="ttd-pj-jabatan" name="jabatan" className="isian" maxLength={80} defaultValue="Kepala Ruangan" /></div>
              <div><label className="lbl" htmlFor="ttd-pj-nip">NIP (opsional)</label><input id="ttd-pj-nip" name="nip" className="isian" inputMode="numeric" maxLength={NIP_KETIK} /></div>
              <button className="kapsul utama">Setujui hasil (QR)</button>
            </FormAksi>
          )}
        </li>
      </ol>
      <p className="redup2 text-[11px]">Dokumen lengkap bila ketiganya ada. QR di PDF bisa dipindai untuk memeriksa nama, jabatan, waktu, dan keaslian isi laporan.</p>
    </section>
  );
}
