import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import * as isi from "../../src/lib/pedoman-emas/isi";
import { MENUNGGU } from "../../src/lib/pedoman-emas/menunggu";
import { susunan } from "../../src/lib/pedoman-emas/susunan";
import { AKAR, bacaCatatan, bacaKeadaan, periksa, susunCatatan } from "../../scripts/pedoman-emas.mjs";

const SARAN = "\nPerbarui src/lib/pedoman-emas/isi.ts, lalu: npm run pedoman:kunci";

test("pedoman EMAS mengikuti aplikasi (gagal = EMAS berubah tanpa pedoman)", () => {
  const { keadaan, galat } = bacaKeadaan(isi, MENUNGGU);
  assert.deepEqual([...galat, ...periksa(keadaan, bacaCatatan())], [], SARAN);
});

test("setiap menu EMAS dijelaskan di pedoman", () => {
  const menu = [...readFileSync(join(AKAR, "src/components/imms/shell.tsx"), "utf8").matchAll(/href: "(\/imms[^"]*)", label: "([^"]+)"/g)];
  assert.ok(menu.length > 25);
  const teks = isi.BAB.map((b) => `${b.menu}|${b.langkah.flatMap((l) => l.butir).join("|")}`).join("|");
  // CMS per bagian dijelaskan bersama sebagai "CMS per bagian".
  const luput = menu.map((m) => m[2]).filter((l) => !/^CMS (Inventaris|Pemeliharaan|Perbaikan|Logistik|Laporan)$/.test(l) && !teks.includes(l));
  assert.deepEqual([...new Set(luput)], []);
});

test("isi pedoman rapi: id, tanggal, tautan, dan huruf yang ada di font PDF", () => {
  assert.equal(new Set(isi.BAB.map((b) => b.id)).size, isi.BAB.length);
  for (const b of isi.BAB) { assert.match(b.id, /^[a-z-]+$/); assert.ok(b.langkah.length && b.sumber.length, b.id); if (b.buka) assert.match(b.buka, /^\/imms/); }
  const tanggal = isi.RIWAYAT.map((r) => r.tanggal);
  assert.deepEqual(tanggal, [...tanggal].sort().reverse(), "RIWAYAT: terbaru di atas");
  for (const t of tanggal) assert.match(t, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(isi.nomorVersi(isi.RIWAYAT.length - 1), "1.0");
  const semua = JSON.stringify([isi.BAB.map((b) => ({ ...b, sumber: undefined })), isi.RIWAYAT, isi.NASKAH_RESMI, MENUNGGU]);
  assert.deepEqual([...new Set(semua.match(/[^\x20-\x7e]/g) ?? [])], [], "pakai huruf dan tanda baca biasa");
});

test("tanpa akun hanya bab umum yang terbaca dan terunduh", () => {
  const umum = susunan(false).filter((b) => b.jenis === "bab").map((b) => b.teks), lengkap = susunan(true).filter((b) => b.jenis === "bab").map((b) => b.teks);
  assert.ok(umum.some((t) => t.includes("Lapor kerusakan")));
  assert.ok(!umum.some((t) => /hak akses|Jejak audit|Data alat/i.test(t)));
  assert.equal(lengkap.length, isi.BAB.length + 2);
});

test("penjaga menolak perubahan yang tidak diikuti pedoman", () => {
  const akar = mkdtempSync(join(tmpdir(), "pedoman-"));
  try {
    cpSync(join(AKAR, "src"), join(akar, "src"), { recursive: true });
    const awal = bacaKeadaan(isi, MENUNGGU, akar), dasar = { ...awal.keadaan, tanpaDampak: {} };
    assert.deepEqual(awal.galat, []);
    const kir = "app/imms/(app)/kir/page.tsx", letak = join(akar, "src", kir), kode = readFileSync(letak, "utf8");

    // 1. Kode berubah, pedoman tidak.
    writeFileSync(letak, `${kode}\n// ubah\n`);
    const k1 = bacaKeadaan(isi, MENUNGGU, akar).keadaan;
    assert.match(periksa(k1, dasar).join(), /kir\/page\.tsx: berubah/);
    assert.match(susunCatatan({ keadaan: k1, dasar, kini: dasar, isi, alasan: "" }).galat.join(), /kir\) belum/);

    // 2. Bab ikut berubah tetapi RIWAYAT tidak, lalu lengkap.
    const BAB = isi.BAB.map((b) => (b.id === "kir" ? { ...b, isi: `${b.isi} Baru.` } : b));
    const isi2 = { ...isi, BAB }, k2 = bacaKeadaan(isi2, MENUNGGU, akar).keadaan;
    assert.match(susunCatatan({ keadaan: k2, dasar, kini: dasar, isi: isi2, alasan: "" }).galat.join(), /RIWAYAT belum ditambah/);
    const salah = { ...isi2, RIWAYAT: [{ tanggal: "2027-01-01", bab: ["lapor"], ubah: ["x"] }, ...isi.RIWAYAT] };
    assert.match(susunCatatan({ keadaan: bacaKeadaan(salah, MENUNGGU, akar).keadaan, dasar, kini: dasar, isi: salah, alasan: "" }).galat.join(), /tidak disebut/);
    const benar = { ...isi2, RIWAYAT: [{ tanggal: "2027-01-01", bab: ["kir"], ubah: ["x"] }, ...isi.RIWAYAT] }, k3 = bacaKeadaan(benar, MENUNGGU, akar).keadaan;
    const jadi = susunCatatan({ keadaan: k3, dasar, kini: dasar, isi: benar, alasan: "" });
    assert.deepEqual(jadi.galat, []);
    assert.deepEqual(periksa(k3, jadi.catatan), []);

    // 3. Perubahan tanpa dampak butuh alasan, dan alasannya berlaku hanya untuk isi berkas itu.
    const lepas = susunCatatan({ keadaan: k1, dasar, kini: dasar, isi, alasan: "hanya komentar" });
    assert.deepEqual(lepas.galat, []);
    assert.equal(lepas.catatan.tanpaDampak[kir].alasan, "hanya komentar");
    assert.deepEqual(susunCatatan({ keadaan: k1, dasar, kini: lepas.catatan, isi, alasan: "" }).galat, []);
    writeFileSync(letak, `${kode}\n// ubah lagi\n`);
    assert.equal(susunCatatan({ keadaan: bacaKeadaan(isi, MENUNGGU, akar).keadaan, dasar, kini: lepas.catatan, isi, alasan: "" }).galat.length, 1);
    writeFileSync(letak, kode);

    // 4. Halaman baru tanpa bab, dan fitur PR yang sudah masuk tetapi teksnya masih menunggu.
    writeFileSync(join(akar, "src/components/imms/fitur-baru.tsx"), "export {};\n");
    assert.match(bacaKeadaan(isi, MENUNGGU, akar).galat.join(), /fitur-baru\.tsx: belum dijelaskan/);
    const masuk = [{ pr: 1, penanda: "components/imms/fitur-baru.tsx", riwayat: "", bab: [] }];
    assert.match(bacaKeadaan(isi, masuk, akar).galat.join(), /PR 1 sudah masuk/);
  } finally { rmSync(akar, { recursive: true, force: true }); }
});
