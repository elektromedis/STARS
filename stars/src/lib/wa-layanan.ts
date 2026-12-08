/**
 * Status layanan WA bawaan (deploy/wa, Baileys) yang dipanggil STARS lewat WA_GATEWAY_URL ".../send".
 * Hanya berlaku untuk layanan bawaan; gateway pihak ketiga (mis. Fonnte) tidak punya /status.
 */
export type StatusWa = { terhubung: boolean; nomor: string | null; qr: string | null; antrean: number; terkirimHari: number; batasHari: number };

const alamat = (jalur: "status" | "keluar") => {
  const u = process.env.WA_GATEWAY_URL ?? "";
  return /\/send\/?$/.test(u) ? u.replace(/\/send\/?$/, `/${jalur}`) : null;
};

/** null = layanan bawaan tidak dipakai / tidak terjangkau. */
export async function statusWa(): Promise<StatusWa | null> {
  const url = alamat("status");
  if (!url || !process.env.WA_GATEWAY_TOKEN) return null;
  try {
    const r = await fetch(url, { headers: { Authorization: process.env.WA_GATEWAY_TOKEN }, cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const j = (await r.json()) as Partial<StatusWa>;
    return typeof j.terhubung === "boolean" ? (j as StatusWa) : null;
  } catch { return null; }
}

export async function putuskanWa(): Promise<boolean> {
  const url = alamat("keluar");
  if (!url || !process.env.WA_GATEWAY_TOKEN) return false;
  const r = await fetch(url, { method: "POST", headers: { Authorization: process.env.WA_GATEWAY_TOKEN }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  return Boolean(r?.ok);
}
