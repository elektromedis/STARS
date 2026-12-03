/** Klien tiruan untuk uji & demo: menyajikan berkas dari folder (SIMGPS_MOCK_DIR) — tidak pernah menghubungi SIMGPS. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cekIzin, type SumberSimgps } from "./client";

export const BERKAS_FIXTURE: Record<string, string> = {
  "/inventory/export": "inventory.xlsx", "/inventory/export-rekap-semua": "rekap.xlsx", "/inventory/export-riwayat-kalibrasi": "riwayat-kalibrasi.xlsx",
  "/record/export/raw": "calibration-raw.xlsx", "/maintenance/schedule/export": "schedule.xlsx",
  "/maintenance": "maintenance.html", "/inspection": "inspection.html", "/complain": "complain.html", "/condition": "condition.html",
};

export class KlienFixture implements SumberSimgps {
  private base = new URL("https://simgps.fixture/");
  public permintaan: string[] = [];
  constructor(private dir: string) {}
  async get(path: string, query?: Record<string, string>) {
    const url = new URL(path.replace(/^\//, ""), this.base);
    for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);
    cekIzin("GET", url, this.base);
    this.permintaan.push(url.pathname + url.search);
    const f = BERKAS_FIXTURE[url.pathname];
    if (!f && /^\/(record\/download|maintenance\/form)\//.test(url.pathname)) return { body: Buffer.from(`%PDF-1.4\n% fixture ${url.pathname}\n%%EOF\n`), contentType: "application/pdf", url: url.href };
    if (!f) throw new Error(`fixture untuk ${url.pathname} tidak ada`);
    return { body: await readFile(join(this.dir, f)), contentType: f.endsWith(".html") ? "text/html" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", url: url.href };
  }
  async logout() {}
}
