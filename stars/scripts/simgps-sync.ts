/**
 * Sinkron SIMGPS dari baris perintah.
 *   npm run simgps:sync -- [--source=inventory,calibration_raw] [--full] [--dry-run]
 * --dry-run : unduh & parse saja, TIDAK menulis ke basis data; cetak ringkasan jumlah baris per sumber.
 * --full    : rentang penuh 2020-01-01 s.d. hari ini untuk preventive/inspeksi (bawaan: otomatis penuh bila belum pernah sukses).
 * Butuh SIMGPS_BASE_URL, SIMGPS_USERNAME, SIMGPS_PASSWORD di .env (atau SIMGPS_MOCK_DIR untuk berkas uji).
 */
import { jalankanSinkron, URUTAN, LABEL_SUMBER } from "../src/lib/integrations/simgps/sync";
import type { KodeSumber } from "../src/lib/integrations/simgps/sources/umum";
import { prisma } from "../src/lib/prisma";

const arg = process.argv.slice(2);
const nilai = (k: string) => arg.find((a) => a.startsWith(`--${k}=`))?.split("=")[1];
const sumber = nilai("source")?.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean) as KodeSumber[] | undefined;
const salah = sumber?.filter((s) => !URUTAN.includes(s));
if (salah?.length) { console.error(`Sumber tidak dikenal: ${salah.join(", ")}. Pilihan: ${URUTAN.join(", ").toLowerCase()}`); process.exit(2); }

jalankanSinkron({ trigger: "MANUAL", oleh: "cli", sumber, penuh: arg.includes("--full") ? true : undefined, dryRun: arg.includes("--dry-run"), log: (s) => console.log(`[simgps] ${s}`) })
  .then((h) => {
    console.log(`\nStatus: ${h.status}${h.runId ? ` (run #${h.runId})` : " (dry-run, tanpa tulis DB)"}`);
    console.table(Object.fromEntries(Object.entries(h.ringkasan).map(([k, r]) => [LABEL_SUMBER[k as KodeSumber] ?? k, { status: r!.status, dibaca: r!.dibaca, baru: r!.baru, diperbarui: r!.diperbarui, dilewati: r!.dilewati, galat: r!.error }])));
    for (const [k, r] of Object.entries(h.ringkasan)) if (r?.catatan.length) console.log(`${k}:\n  - ${r.catatan.slice(0, 8).join("\n  - ")}`);
    process.exitCode = h.status === "FAILED" ? 1 : 0;
  })
  .catch((e) => { console.error("Sinkron SIMGPS GAGAL:", (e as Error).message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
