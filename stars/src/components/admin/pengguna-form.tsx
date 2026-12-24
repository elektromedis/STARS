"use client";
import { ROLE } from "@/lib/role-daftar";

import { useActionState, useState } from "react";
import { CheckCircle2, KeyRound, Loader2, Pencil, UserPlus, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { buatPengguna, setelUlangSandi, setujuiPendaftar, tolakPendaftar, ubahPengguna, type StatusAksi } from "@/app/admin/pengguna/actions";

type Unit = { id: number; nama: string };

function Pesan({ status }: { status: StatusAksi }) {
  if (!status) return null;
  return status.error
    ? <p role="alert" className="flex items-center gap-2 text-sm text-red-700"><XCircle className="size-4" /> {status.error}</p>
    : <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> {status.ok}</p>;
}

function PilihanPeranUnit({ units, peranBoleh, peran, unitKerjaId, role }: { units: Unit[]; peranBoleh: string[]; peran?: string; unitKerjaId?: number | null; role?: string | null }) {
  const [tingkat, setTingkat] = useState(peran ?? "Operator");
  const [jabatan, setJabatan] = useState(role ?? "");
  const pilihRole = (v: string) => {
    setJabatan(v);
    const t = ROLE.find((r) => r.nama === v)?.tingkat;
    if (t && peranBoleh.includes(t)) setTingkat(t); // tingkatan mengikuti bawaan peran (tetap bisa diubah)
  };
  return (
    <>
      <label className="grid gap-1 text-xs font-medium text-muted-foreground">Peran
        <Select name="role" value={jabatan} onChange={(e) => pilihRole(e.target.value)}>
          <option value="">— ikuti tingkatan —</option>
          {ROLE.filter((r) => peranBoleh.includes(r.tingkat) || r.nama === jabatan).map((r) => <option key={r.nama} value={r.nama}>{r.nama}</option>)}
          {/* Peran tambahan (dibuat di EMAS → CMS Pengguna) tetap terpilih agar tidak terhapus saat disimpan dari sini. */}
          {role && !ROLE.some((r) => r.nama === role) && <option value={role}>{role} (tambahan)</option>}
        </Select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-muted-foreground">Tingkatan sistem
        <Select name="peran" value={tingkat} onChange={(e) => setTingkat(e.target.value)} required>{peranBoleh.map((p) => <option key={p} value={p}>{p}</option>)}</Select>
      </label>
      <label className="grid gap-1 text-xs font-medium text-muted-foreground">Batas unit kerja (Operator & Viewer)
        <Select name="unitKerjaId" defaultValue={unitKerjaId ?? ""}>
          <option value="">Semua unit</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}
        </Select>
      </label>
    </>
  );
}

export function FormPenggunaBaru({ units, peranBoleh }: { units: Unit[]; peranBoleh: string[] }) {
  const [status, aksi, pending] = useActionState<StatusAksi, FormData>(buatPengguna, undefined);
  return (
    <form action={aksi} className="grid gap-3 md:grid-cols-6 md:items-end">
      <label className="grid gap-1 text-xs font-medium text-muted-foreground md:col-span-1">Nama<Input name="nama" required minLength={2} /></label>
      <label className="grid gap-1 text-xs font-medium text-muted-foreground md:col-span-2">Email atau nama pengguna<Input name="email" autoCapitalize="none" required /></label>
      <label className="grid gap-1 text-xs font-medium text-muted-foreground">Sandi awal<Input name="sandi" type="text" required minLength={8} placeholder="min. 8 karakter" /></label>
      <PilihanPeranUnit units={units} peranBoleh={peranBoleh} />
      <div className="md:col-span-6 flex items-center justify-between gap-3">
        <Pesan status={status} />
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Tambah</Button>
      </div>
    </form>
  );
}

export function BarisPengguna({ pengguna: p, units, peranBoleh, sayaSendiri }: {
  pengguna: { id: number; nama: string; email: string; peran: string; role?: string | null; unitKerjaId: number | null; unitKerja: string | null; aktif: boolean; terakhirLogin: string | null; terkunci: boolean };
  units: Unit[]; peranBoleh: string[]; sayaSendiri: boolean;
}) {
  const [buka, setBuka] = useState<"" | "ubah" | "sandi">("");
  const [stUbah, aksiUbah, pUbah] = useActionState<StatusAksi, FormData>(ubahPengguna, undefined);
  const [stSandi, aksiSandi, pSandi] = useActionState<StatusAksi, FormData>(setelUlangSandi, undefined);
  const bolehEdit = peranBoleh.length > 0;
  const tgl = p.terakhirLogin ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(p.terakhirLogin)) : "belum pernah";
  return (
    <div className="rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-medium text-navy-800">{p.nama} {sayaSendiri && <span className="text-xs text-muted-foreground">(Anda)</span>}</div>
          <div className="text-xs text-muted-foreground">{p.email} • login terakhir: {tgl}</div>
        </div>
        <Badge variant="teal">{p.peran}</Badge>
        {p.role && <Badge variant="outline">{p.role}</Badge>}
        {p.unitKerja && <Badge variant="outline">{p.unitKerja}</Badge>}
        {!p.aktif && <Badge variant="danger">Nonaktif</Badge>}
        {p.terkunci && <Badge variant="warning">Terkunci</Badge>}
        {bolehEdit && (
          <>
            <Button variant="outline" size="sm" onClick={() => setBuka(buka === "ubah" ? "" : "ubah")}><Pencil /> Ubah</Button>
            <Button variant="outline" size="sm" onClick={() => setBuka(buka === "sandi" ? "" : "sandi")}><KeyRound /> Sandi</Button>
          </>
        )}
      </div>
      {buka === "ubah" && (
        <form action={aksiUbah} className="mt-3 grid gap-3 border-t pt-3 md:grid-cols-6 md:items-end">
          <input type="hidden" name="id" value={p.id} />
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">Nama<Input name="nama" defaultValue={p.nama} required /></label>
          <label className="grid gap-1 text-xs font-medium text-muted-foreground md:col-span-2">Email atau nama pengguna<Input name="email" autoCapitalize="none" defaultValue={p.email} required /></label>
          <PilihanPeranUnit units={units} peranBoleh={peranBoleh} peran={p.peran} unitKerjaId={p.unitKerjaId} role={p.role} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={p.aktif} disabled={sayaSendiri} /> Aktif</label>
          <div className="md:col-span-6 flex items-center justify-between gap-3"><Pesan status={stUbah} /><Button type="submit" size="sm" disabled={pUbah}>{pUbah ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Simpan perubahan</Button></div>
        </form>
      )}
      {buka === "sandi" && (
        <form action={aksiSandi} className="mt-3 flex flex-wrap items-end gap-3 border-t pt-3">
          <input type="hidden" name="id" value={p.id} />
          <label className="grid gap-1 text-xs font-medium text-muted-foreground">Sandi baru<Input name="sandi" type="text" required minLength={8} placeholder="min. 8 karakter" /></label>
          <Button type="submit" size="sm" disabled={pSandi}>{pSandi ? <Loader2 className="animate-spin" /> : <KeyRound />} Setel ulang</Button>
          <Pesan status={stSandi} />
        </form>
      )}
    </div>
  );
}

/** Satu pendaftar mandiri yang menunggu persetujuan: pilih peran & unit lalu Setujui, atau Tolak. */
export function BarisPendaftar({ p, units, peranBoleh }: {
  p: { id: number; nama: string; email: string; unitKerjaId: number | null; unitKerja: string | null; catatan: string | null; dibuat: string };
  units: Unit[]; peranBoleh: string[];
}) {
  const [stS, aksiS, pS] = useActionState<StatusAksi, FormData>(setujuiPendaftar, undefined);
  const [stT, aksiT, pT] = useActionState<StatusAksi, FormData>(tolakPendaftar, undefined);
  const tgl = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(p.dibuat));
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
      <div className="font-medium text-navy-800">{p.nama} <Badge variant="warning" className="ml-1">Menunggu</Badge></div>
      <div className="text-xs text-muted-foreground">{p.email} • daftar {tgl}{p.unitKerja ? ` • unit ${p.unitKerja}` : ""}</div>
      {p.catatan && <p className="mt-1 text-sm text-navy-800">&ldquo;{p.catatan}&rdquo;</p>}
      <form action={aksiS} className="mt-3 grid gap-3 border-t pt-3 sm:grid-cols-3 sm:items-end">
        <input type="hidden" name="id" value={p.id} />
        <PilihanPeranUnit units={units} peranBoleh={peranBoleh.length ? peranBoleh : ["Viewer"]} peran="Viewer" unitKerjaId={p.unitKerjaId} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={pS || pT}>{pS ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Setujui</Button>
          <Button type="submit" size="sm" variant="outline" formAction={aksiT} disabled={pS || pT} className="text-red-700">{pT ? <Loader2 className="animate-spin" /> : <XCircle />} Tolak</Button>
        </div>
      </form>
      <div className="mt-2"><Pesan status={stS ?? stT} /></div>
    </div>
  );
}
