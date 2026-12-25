import { sesiImms, peranEmas } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { cukup } from "@/lib/peran";
import { roleBawaan, semuaRole } from "@/lib/role";
import { emailSiap } from "@/lib/email";
import { bacaPref, waSiap } from "@/lib/notif-kirim";
import { keluarImms as keluar, aturModeDosen } from "@/app/imms/actions";
import { AturNotifikasi } from "@/app/akun/atur-notifikasi";
import { TautanTamu } from "@/components/imms/tautan-tamu";
import { ProfilSaya } from "@/components/imms/profil/profil-saya";
import { statusBerlaku, urlFoto } from "@/lib/profil";
import { penanggungJawab, ruanganPilihan } from "@/lib/profil-server";
import { statusDosen, statusTamu } from "@/lib/tamu";

export const metadata = { title: "Akun Saya" };

export default async function AkunEmas() {
  const s = await sesiImms();
  const id = Number(s.user.id); // NaN untuk Tamu/Dosen: tanpa profil
  const u = Number.isInteger(id) && id > 0 ? await prisma.pengguna.findUnique({ where: { id }, include: { unitKerja: { select: { nama: true } }, ruangan: { select: { unitKerjaId: true } } }, omit: { sandiHash: true, tokenKalender: true } }) : null;
  const ruangan = u ? await ruanganPilihan(u.unitKerjaId) : [];
  const ruanganId = ruangan.some((r) => r.id === u?.ruanganId) ? u!.ruanganId : null; // unit diganti admin → kembali ke "semua"
  const pj = u ? await penanggungJawab(u.unitKerjaId ?? (ruanganId ? u.ruangan!.unitKerjaId : null), ruanganId) : [];
  const operator = cukup(s.user.peran, "Operator");
  const [lapor, laporSelesai, kerja, kerjaSelesai, ket] = u ? await Promise.all([
    prisma.permintaanKerja.count({ where: { pelaporId: u.id } }), prisma.permintaanKerja.count({ where: { pelaporId: u.id, status: "Selesai" } }),
    operator ? prisma.perintahKerja.count({ where: { teknisiId: u.id, status: { in: ["Terbuka", "Dikerjakan"] } } }) : 0, operator ? prisma.perintahKerja.count({ where: { teknisiId: u.id, status: "Selesai" } }) : 0,
    semuaRole().then((r) => r.find((x) => x.nama === (u.role ?? roleBawaan(u.peran)))?.ket ?? ""),
  ]) : [0, 0, 0, 0, ""];
  const angka = [{ v: lapor, k: "laporan saya kirim" }, { v: laporSelesai, k: "laporan saya selesai" }, ...(operator ? [{ v: kerja, k: "perintah kerja berjalan" }, { v: kerjaSelesai, k: "perintah kerja selesai" }] : [])];
  const grup = [...new Set(ruangan.map((r) => r.unitKerja.nama))].map((unit) => ({ unit, item: ruangan.filter((r) => r.unitKerja.nama === unit).map(({ id, nama }) => ({ id, nama })) }));
  const admin = cukup(s.user.peran, "Admin");
  const tamu = admin ? await statusTamu() : undefined;
  const dosen = admin ? await statusDosen() : null;
  const pref = u && cukup(s.user.peran, "Operator") ? await bacaPref(u.id) : null;
  return (
    <div className="space-y-5">
      {u ? (
        <ProfilSaya nama={u.nama} login={u.email} peran={await peranEmas(s.user)} jabatan={u.catatanDaftar} unit={u.unitKerja?.nama ?? null}
          foto={urlFoto(u.id, u.foto)} status={statusBerlaku(u)?.kode ?? null} ruanganId={ruanganId} ruangan={grup} pj={pj} presentasi={{ ketPeran: ket, angka }}
          nilai={{ telepon: u.telepon, nip: u.nip, noStr: u.noStr, noSip: u.noSip, pangkat: u.pangkat }} />
      ) : (
        <section className="kaca panel"><h2>{s.user.nama}</h2><p className="redup text-[13px]">{await peranEmas(s.user)}</p></section>
      )}
      {pref && (
        <section className="kaca panel">
          <h2>Notifikasi email &amp; WhatsApp</h2>
          <p className="redup mb-3 text-[12px]">Ringkasan perubahan data oleh orang lain di STARS, EMAS, dan hasil sinkron TRILUX.</p>
          <AturNotifikasi email={pref.email} wa={pref.wa} emailSiap={emailSiap()} waSiap={waSiap()} />
        </section>
      )}
      {admin && (
        <section className="kaca panel">
          <h2>Mode Dosen Pembimbing</h2>
          <p className="redup mb-3 text-[12px]">Saat aktif, siapa pun yang membuka alamat EMAS langsung masuk ke <b>Dashboard Dosen Pembimbing</b>: melihat semua fitur, tanpa akun, tanpa bisa mengubah data, dan tanpa akses STARS. Matikan setelah bimbingan/ujian selesai.</p>
          {dosen ? (
            <form action={aturModeDosen} className="flex flex-wrap items-center gap-2 text-[13px]">
              <span>Aktif sampai <b>{new Date(dosen.sampai).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}</b></span>
              <input type="hidden" name="hari" value="0" /><button className="kapsul">Matikan sekarang</button>
            </form>
          ) : (
            <form action={aturModeDosen} className="flex flex-wrap items-end gap-2">
              <div><label className="lbl" htmlFor="hari-dosen">Aktif selama</label>
                <select id="hari-dosen" name="hari" defaultValue="7">{[1, 3, 7, 14, 30].map((h) => <option key={h} value={h}>{h} hari</option>)}</select></div>
              <button className="kapsul utama">Aktifkan</button>
            </form>
          )}
        </section>
      )}
      {tamu !== undefined && <section className="kaca panel"><h2>Tautan pratinjau tanpa akun</h2><TautanTamu aktif={tamu} /></section>}
      <form action={keluar}><button className="kapsul" type="submit">Keluar</button></form>
    </div>
  );
}
