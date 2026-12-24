import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { keluarImms } from "@/app/imms/actions";
import { wajibGantiSandi } from "@/lib/wajib-sandi";
import { FormGantiSandi } from "./form";

export const metadata: Metadata = { title: "Ganti sandi awal" };
export const dynamic = "force-dynamic";

/** Akun dengan sandi buatan admin berhenti di sini sampai sandinya diganti (lihat lib/wajib-sandi.ts). */
export default async function Page() {
  const s = await auth();
  if (!s?.user) redirect("/imms/login");
  if (!(await wajibGantiSandi(s.user.id))) redirect("/imms");
  return (
    <div className="imms-masuk">
      <div className="kaca w-full max-w-[380px] rounded-[26px] p-7">
        <h1 className="text-xl font-bold">Ganti sandi awal</h1>
        <p className="redup mb-4 mt-1 text-[13px]">Halo {s.user.nama}. Buat sandi sendiri dulu. Sandi di kartu tidak berlaku lagi setelah ini.</p>
        <FormGantiSandi pengguna={s.user.email ?? ""} />
        <form action={keluarImms} className="mt-3 text-center"><button className="tautan text-[12px]" type="submit">Keluar</button></form>
      </div>
    </div>
  );
}
