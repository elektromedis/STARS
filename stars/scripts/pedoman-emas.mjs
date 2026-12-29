/**
 * Penjaga pedoman EMAS. Tanpa pustaka tambahan; perlu Node 22.18 atau lebih baru.
 *
 *   npm run pedoman:periksa                       gagal bila EMAS berubah tetapi pedoman belum mengikuti
 *   npm run pedoman:kunci                         catat keadaan sekarang setelah pedoman diperbarui
 *   npm run pedoman:kunci -- --tanpa-dampak "..."  bila perubahan kode tidak mengubah apa pun bagi pengguna
 *
 * Cara kerja: src/lib/pedoman-emas/sidik.json menyimpan sidik (hash) tiap berkas EMAS dan tiap bab pedoman.
 * Berkas berubah tanpa dicatat ulang = gagal. Saat dicatat ulang, minimal satu bab yang menjelaskan berkas itu harus
 * ikut berubah, dan RIWAYAT harus bertambah.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const AKAR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SIDIK = "src/lib/pedoman-emas/sidik.json";
/** Folder yang seluruh isinya EMAS. Berkas baru di sini wajib punya bab (atau masuk TANPA_BAB). */
const FOLDER = ["app/imms", "components/imms", "components/allies", "app/api/imms", "app/api/allies", "app/(sifarmalkes)/lapor", "app/riwayat"];
/** Gaya dan gambar tidak dijaga: tidak mengubah langkah pemakaian. */
const DIJAGA = /\.(tsx?|jsx?|mjs)$/;

const hash = (t) => createHash("sha256").update(t).digest("hex").slice(0, 16);
const kena = (sumber, berkas) => (sumber.endsWith("/") ? berkas.startsWith(sumber) : berkas === sumber);

function telusuri(folder, akar) {
  const d = join(akar, "src", folder);
  if (!existsSync(d)) return [];
  return readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? telusuri(`${folder}/${e.name}`, akar) : DIJAGA.test(e.name) ? [`${folder}/${e.name}`] : []));
}

/** Baca keadaan repo sekarang: sidik berkas, sidik bab, dan aturan yang dilanggar tanpa melihat catatan lama. */
export function bacaKeadaan(isi, menunggu, akar = AKAR) {
  const { BAB, TANPA_BAB, RIWAYAT } = isi, galat = [];
  const semua = [...new Set([...FOLDER.flatMap((f) => telusuri(f, akar)), ...BAB.flatMap((b) => b.sumber.filter((s) => !s.endsWith("/") && existsSync(join(akar, "src", s))))])].sort();
  const berkas = {};
  for (const f of semua) {
    if (BAB.some((b) => b.sumber.some((s) => kena(s, f)))) berkas[f] = hash(readFileSync(join(akar, "src", f), "utf8").replace(/\r\n/g, "\n"));
    else if (!TANPA_BAB.some((s) => kena(s, f))) galat.push(`${f}: belum dijelaskan bab mana pun. Tambahkan ke "sumber" bab yang tepat, buat bab baru, atau masukkan ke TANPA_BAB bila pengguna tidak perlu tahu.`);
  }
  for (const s of [...new Set([...BAB.flatMap((b) => b.sumber), ...TANPA_BAB])]) if (!existsSync(join(akar, "src", s))) galat.push(`${s}: disebut di pedoman tetapi berkasnya tidak ada lagi.`);
  // "sumber" tidak ikut disidik: menambah berkas ke daftar bukan berarti kalimatnya sudah diperbarui.
  const bab = Object.fromEntries(BAB.map((b) => [b.id, hash(JSON.stringify({ ...b, sumber: undefined }))]));
  if (Object.keys(bab).length !== BAB.length) galat.push("Ada id bab yang sama.");
  for (const r of RIWAYAT) for (const id of r.bab) if (!bab[id]) galat.push(`RIWAYAT menyebut bab "${id}" yang tidak ada.`);
  for (const m of menunggu) if (existsSync(join(akar, "src", m.penanda))) galat.push(`PR ${m.pr} sudah masuk, tetapi teks pedomannya masih di menunggu.ts. Pindahkan ke isi.ts.`);
  return { keadaan: { riwayat: RIWAYAT.length, bab, berkas }, galat };
}

const beda = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();

/** Bandingkan keadaan sekarang dengan catatan sidik. */
export function periksa(keadaan, catatan) {
  const galat = beda(catatan.berkas, keadaan.berkas).map((f) => `${f}: berubah, pedoman belum dicatat ulang.`);
  for (const b of beda(catatan.bab, keadaan.bab)) galat.push(`Bab "${b}": berubah, belum dicatat ulang.`);
  if (catatan.riwayat !== keadaan.riwayat) galat.push("RIWAYAT berubah, belum dicatat ulang.");
  return galat;
}

/** Aturan saat mencatat ulang. `dasar` = catatan di main (atau catatan sekarang bila main tidak terbaca). */
export function susunCatatan({ keadaan, dasar, kini, isi, alasan }) {
  const galat = [], babBerubah = beda(dasar.bab, keadaan.bab), entri = isi.RIWAYAT.slice(0, Math.max(0, keadaan.riwayat - dasar.riwayat));
  if (keadaan.riwayat < dasar.riwayat) galat.push("RIWAYAT lebih pendek daripada di main. Gabungkan main dulu, dan jangan menghapus catatan lama.");
  else if (babBerubah.length && !entri.length) galat.push(`Bab berubah (${babBerubah.join(", ")}), tetapi RIWAYAT belum ditambah.`);
  else for (const b of babBerubah) if (keadaan.bab[b] && !entri.some((r) => r.bab.includes(b))) galat.push(`Bab "${b}" berubah, tetapi tidak disebut di "bab" pada catatan RIWAYAT yang baru.`);
  const tanpaDampak = { ...dasar.tanpaDampak };
  for (const f of beda(dasar.berkas, keadaan.berkas)) {
    const sidik = keadaan.berkas[f] ?? "dihapus";
    if (isi.BAB.some((b) => babBerubah.includes(b.id) && b.sumber.some((s) => kena(s, f)))) { delete tanpaDampak[f]; continue; }
    const lama = kini.tanpaDampak?.[f];
    if (alasan) tanpaDampak[f] = { sidik, alasan };
    else if (lama?.sidik === sidik) tanpaDampak[f] = lama;
    else galat.push(`${f}: berubah, tetapi bab yang menjelaskannya (${isi.BAB.filter((b) => b.sumber.some((s) => kena(s, f))).map((b) => b.id).join(", ")}) belum. Perbarui babnya, atau pakai --tanpa-dampak "alasan".`);
  }
  const urut = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { galat, catatan: { riwayat: keadaan.riwayat, bab: urut(keadaan.bab), berkas: urut(keadaan.berkas), tanpaDampak: urut(tanpaDampak) } };
}

export async function muat(akar = AKAR) {
  const ambil = (f) => import(pathToFileURL(join(akar, "src/lib/pedoman-emas", f)).href);
  return { isi: await ambil("isi.ts"), menunggu: (await ambil("menunggu.ts")).MENUNGGU };
}
export const bacaCatatan = (akar = AKAR) => JSON.parse(readFileSync(join(akar, SIDIK), "utf8"));

function catatanMain() {
  try {
    const letak = relative(execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: AKAR, encoding: "utf8" }).trim(), join(AKAR, SIDIK)).split(sep).join("/");
    return JSON.parse(execFileSync("git", ["show", `origin/main:${letak}`], { cwd: AKAR, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  } catch { return null; }
}

async function jalankan(argumen) {
  const selesai = (galat, ok) => {
    if (!galat.length) { console.log(ok); return; }
    console.error(`Pedoman EMAS belum sesuai (${galat.length}):\n- ${galat.join("\n- ")}\n\nPerbarui src/lib/pedoman-emas/isi.ts, tambah catatan di RIWAYAT, lalu: npm run pedoman:kunci`);
    process.exitCode = 1;
  };
  const { isi, menunggu } = await muat(), { keadaan, galat } = bacaKeadaan(isi, menunggu);
  if (argumen[0] !== "kunci") {
    const ada = existsSync(join(AKAR, SIDIK));
    return selesai([...galat, ...(ada ? periksa(keadaan, bacaCatatan()) : ["sidik.json belum ada."])], `Pedoman EMAS versi ${isi.VERSI} sesuai dengan aplikasi (${Object.keys(keadaan.berkas).length} berkas, ${isi.BAB.length} bab).`);
  }
  const i = argumen.indexOf("--tanpa-dampak"), alasan = i < 0 ? "" : (argumen[i + 1] ?? "").trim();
  if (i >= 0 && alasan.length < 10) galat.push('--tanpa-dampak butuh alasan yang jelas, misalnya "hanya merapikan kode".');
  const kini = existsSync(join(AKAR, SIDIK)) ? bacaCatatan() : null, dasar = catatanMain() ?? kini;
  if (!dasar) { // pertama kali
    if (!galat.length) writeFileSync(join(AKAR, SIDIK), JSON.stringify({ ...keadaan, tanpaDampak: {} }, null, 1) + "\n");
    return selesai(galat, "Catatan pertama dibuat.");
  }
  const h = susunCatatan({ keadaan, dasar, kini: kini ?? dasar, isi, alasan });
  galat.push(...h.galat);
  if (!galat.length) writeFileSync(join(AKAR, SIDIK), JSON.stringify(h.catatan, null, 1) + "\n");
  selesai(galat, `Pedoman EMAS versi ${isi.VERSI} dicatat.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void jalankan(process.argv.slice(2)); // bukan await: tsx memuat berkas ini sebagai CommonJS
