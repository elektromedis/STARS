"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { putuskanWaAksi, ujiWaAksi, type StatusAksi } from "@/app/admin/sistem/actions";

type Status = { terhubung: boolean; nomor: string | null; antrean: number; terkirimHari: number; batasHari: number };

/** Tautan nomor WA RS ke layanan WA bawaan (scan QR), status antrean, uji kirim. */
export function PanelWa({ status, qr, gateway }: { status: Status | null; qr: string | null; gateway: "bawaan" | "lain" | "tidak" }) {
  const router = useRouter();
  const [stPutus, aksiPutus, jalanPutus] = useActionState<StatusAksi, FormData>(putuskanWaAksi, undefined);
  const [stUji, aksiUji, jalanUji] = useActionState<StatusAksi, FormData>(ujiWaAksi, undefined);
  // Saat menunggu pindai QR, muat ulang status tiap 5 detik (QR WhatsApp berganti tiap ~20 detik).
  useEffect(() => {
    if (gateway !== "bawaan" || status?.terhubung) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [gateway, status?.terhubung, router]);

  if (gateway === "tidak") return <p className="text-sm text-muted-foreground">WhatsApp otomatis belum diaktifkan di server (WA_GATEWAY_URL kosong). Email tetap terkirim bila SMTP aktif.</p>;
  const uji = (
    <form action={aksiUji} className="flex max-w-md flex-wrap gap-2">
      <Input name="wa" placeholder="Nomor uji, mis. 0812xxxxxxx" inputMode="tel" maxLength={20} className="min-w-0 flex-1" />
      <Button type="submit" variant="outline" disabled={jalanUji}><Send /> Kirim uji</Button>
      {stUji?.ok && <p className="w-full text-sm text-emerald-700" role="status">{stUji.ok}</p>}
      {stUji?.error && <p className="w-full text-sm text-red-700" role="alert">{stUji.error}</p>}
    </form>
  );
  if (gateway === "lain") return <div className="grid gap-3 text-sm"><p>WhatsApp dikirim lewat gateway pihak ketiga.</p>{uji}</div>;
  if (!status) return <p className="text-sm text-red-700">Layanan WA bawaan tidak terjangkau. Pastikan profil <code>wa</code> menyala di server.</p>;

  return (
    <div className="grid gap-4 text-sm">
      {status.terhubung ? (
        <>
          <p className="flex flex-wrap items-center gap-2"><span className="size-2.5 rounded-full bg-emerald-500" aria-hidden />
            <strong>Terhubung</strong>{status.nomor && <> sebagai <strong>0{status.nomor.slice(2)}</strong></>}
            <span className="text-muted-foreground">· terkirim hari ini {status.terkirimHari}/{status.batasHari} · antrean {status.antrean}</span></p>
          {uji}
          <form action={aksiPutus}>
            <Button type="submit" variant="outline" disabled={jalanPutus} className="text-red-700"><LogOut /> Putuskan nomor ini</Button>
            {stPutus?.ok && <p className="mt-2 text-emerald-700" role="status">{stPutus.ok}</p>}
            {stPutus?.error && <p className="mt-2 text-red-700" role="alert">{stPutus.error}</p>}
          </form>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-start">
          {qr ? <img src={qr} alt="Kode QR untuk menautkan WhatsApp" width={240} height={240} className="rounded-lg border bg-white p-2" />
            : <p className="text-muted-foreground">Menyiapkan kode QR…</p>}
          <ol className="list-decimal space-y-1 pl-5">
            <li>Siapkan HP dengan <strong>nomor WhatsApp khusus RS</strong> (bukan nomor pribadi).</li>
            <li>Buka WhatsApp → <strong>Perangkat tertaut</strong> → <strong>Tautkan perangkat</strong>.</li>
            <li>Pindai kode QR di samping. Halaman ini diperbarui otomatis.</li>
            <li className="flex items-start gap-1 text-amber-800"><Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />Cara ini tidak resmi; WhatsApp bisa memblokir nomor yang mengirim terlalu banyak pesan. STARS membatasi {status.batasHari} pesan/hari dengan jeda antarpesan.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
