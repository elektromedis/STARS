/** Penjadwal sederhana bergaya cron (menit jam tgl bulan hari), dievaluasi pada jam dinding WIB. Bawaan: 02:00 & 13:00 WIB. */
export const CRON_BAWAAN = "0 2,13 * * *";

function cocokBagian(bagian: string, nilai: number, min: number, max: number): boolean {
  return bagian.split(",").some((p) => {
    const [rentang, langkahS] = p.split("/");
    const langkah = langkahS ? Number(langkahS) : 1;
    if (!(langkah >= 1)) return false;
    let a = min, b = max;
    if (rentang !== "*") { const [x, y] = rentang.split("-").map(Number); a = x; b = y ?? (langkahS ? max : x); }
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < min || b > max) return false;
    return nilai >= a && nilai <= b && (nilai - a) % langkah === 0;
  });
}

/** true bila `waktu` (dibaca sebagai WIB) cocok dengan ekspresi 5 bagian. Ekspresi tidak valid → false. */
export function cocokCron(expr: string, waktu: Date): boolean {
  const b = expr.trim().split(/\s+/);
  if (b.length !== 5) return false;
  const w = new Date(waktu.getTime() + 7 * 3_600_000);
  const nilai = [w.getUTCMinutes(), w.getUTCHours(), w.getUTCDate(), w.getUTCMonth() + 1, w.getUTCDay()];
  const batas: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]];
  return b.every((x, i) => cocokBagian(x, nilai[i], batas[i][0], batas[i][1]));
}

export const cronValid = (expr: string) => { const b = expr.trim().split(/\s+/); return b.length === 5 && b.every((x) => /^[\d*,\-/]+$/.test(x)); };
