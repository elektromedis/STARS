import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bersihkanCms, CMS_BAWAAN, kenaliVersi, VERSI_BAWAAN, VERSI_TAMPILAN, versiBaru, versiEtalase } from "../../src/lib/emas-cms";
import { BABAK, BAGIAN, JENDELA_BABAK, judulTenang, KUNCI_GULIR, MENU_GAMBAR, RINCI_BAGIAN, SIMULASI_AWAL } from "../../src/components/imms/baru/isi";
import { hitungEm, intervalDariEm } from "../../src/lib/imms-hitung";
import { FUNGSI_ALAT, KEBUTUHAN_PEMELIHARAAN, RISIKO_FISIK } from "../../src/lib/risiko-who";
import { Model } from "../../src/components/imms/baru/model-monitor";

test("versi bawaan 2.0.0, juga untuk CMS lama yang belum punya versi", () => {
  assert.equal(VERSI_BAWAAN, "2.0.0");
  assert.equal(CMS_BAWAAN.tampilan.versi, "2.0.0");
  assert.equal(bersihkanCms({ tampilan: { aksen: "#112233" } }).tampilan.versi, "2.0.0");
  assert.equal(bersihkanCms({ tampilan: { versi: "9.9.9" } }).tampilan.versi, "2.0.0");
});

test("tiap versi bertahan setelah disimpan; isian lain tidak berubah", () => {
  const isi = bersihkanCms({ identitas: { nama: "EMAS" }, tampilan: { aksen: "#112233", animasi: "morph" }, menu: { "/imms/kir": { label: "KIR" } } });
  for (const v of VERSI_TAMPILAN) {
    const hasil = bersihkanCms(JSON.parse(JSON.stringify({ ...isi, tampilan: { ...isi.tampilan, versi: v.kode } })));
    assert.equal(hasil.tampilan.versi, v.kode);
    assert.deepEqual({ ...hasil, tampilan: { ...hasil.tampilan, versi: "x" } }, { ...isi, tampilan: { ...isi.tampilan, versi: "x" } });
  }
  assert.deepEqual(VERSI_TAMPILAN.map((v) => [v.kode, versiBaru(v.kode)]), [["5.0.0", true], ["4.0.0", true], ["3.0.0", true], ["2.0.0", true], ["1.0.0", false]]);
});

test("nomor lama 1.1.0 dan 1.1.1 yang masih tersimpan tetap dikenali sebagai 2.0.0 dan 3.0.0", () => {
  assert.equal(bersihkanCms({ tampilan: { versi: "1.1.0" } }).tampilan.versi, "2.0.0");
  assert.equal(bersihkanCms({ tampilan: { versi: "1.1.1" } }).tampilan.versi, "3.0.0");
  assert.deepEqual(["4.0.0", "1.1.1", "1.0.0", "toString", "", undefined, 4].map(kenaliVersi), ["4.0.0", "3.0.0", "1.0.0", undefined, undefined, undefined, undefined]);
});

test("setiap menu EMAS punya gambar sendiri untuk versi 4.0.0", () => {
  const shell = readFileSync("src/components/imms/shell.tsx", "utf8"), tanpa = [...shell.matchAll(/href: "(\/imms\/[^"]+)", label/g)].map((m) => m[1]).filter((h) => !(h in MENU_GAMBAR));
  assert.deepEqual(tanpa, []);
});

test("judulTenang: huruf besar semua jadi kalimat biasa, teks lain dibiarkan", () => {
  assert.equal(judulTenang("KENALI. RAWAT. KENDALIKAN."), "Kenali. Rawat. Kendalikan.");
  assert.equal(judulTenang("Alat siap, pasien aman"), "Alat siap, pasien aman");
});

test("adegan gulir lengkap dan model tergambar di setiap pose tanpa galat", () => {
  assert.equal(BABAK.length, JENDELA_BABAK.length);
  assert.deepEqual([KUNCI_GULIR[0][0], KUNCI_GULIR.at(-1)![0]], [0, 1]);
  for (let i = 1; i < KUNCI_GULIR.length; i++) assert.ok(KUNCI_GULIR[i][0] > KUNCI_GULIR[i - 1][0]);
  let titik = 0;
  const ctx = new Proxy({}, { get: (_t, k) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : k === "canvas" ? { width: 800, height: 500 } : (...a: unknown[]) => { titik++; for (const x of a) if (typeof x === "number") assert.ok(Number.isFinite(x), String(k)); }), set: () => true });
  for (const p of [...BAGIAN.map((b) => b.p), ...KUNCI_GULIR.map((k) => k[1])]) Model.gambar(ctx as never, 800, 500, { urai: 0, fx: 0, fy: 0, fz: 0, dx: 0, dy: 0, tembus: 0, ...p }, 1.7);
  assert.ok(titik > 5000);
});

test("5.0.0: memakai menu etalase, dan contoh hitungan EM mengikuti rumus EMAS", () => {
  assert.deepEqual(VERSI_TAMPILAN.filter((v) => versiEtalase(v.kode)).map((v) => v.kode), ["5.0.0", "4.0.0"]);
  const em = (s: (typeof SIMULASI_AWAL)[number], rusak = s.rusak) => hitungEm({ emFungsi: s.f, emRisiko: s.a, emPemeliharaan: s.m, emRiwayatAwal: null }, rusak);
  assert.deepEqual(SIMULASI_AWAL.map((s) => em(s).total), [8, 11, 13, 19]);
  // Monitor yang sering rusak: 13 jadi 15, inspeksi dari setahun sekali jadi dua kali (sama dengan BABAK).
  assert.deepEqual([em(SIMULASI_AWAL[2]).interval, em(SIMULASI_AWAL[2], 6).total, em(SIMULASI_AWAL[2], 6).interval], [12, 15, 6]);
  for (const s of SIMULASI_AWAL) assert.ok(FUNGSI_ALAT.some((p) => p.nilai === s.f) && RISIKO_FISIK.some((p) => p.nilai === s.a) && KEBUTUHAN_PEMELIHARAAN.some((p) => p.nilai === s.m));
});

test("5.0.0: rincian tiap bagian lengkap dan batas intervalnya benar", () => {
  assert.equal(RINCI_BAGIAN.length, BAGIAN.length);
  assert.equal(BAGIAN[2].n, "Nilai EM");
  assert.deepEqual([11, 12, 14, 15, 18, 19].map(intervalDariEm), [null, 12, 12, 6, 6, 4]);
  assert.deepEqual([hitungEm({ emFungsi: 7, emRisiko: 3, emPemeliharaan: 3, emRiwayatAwal: null }, 0).h, hitungEm({ emFungsi: 7, emRisiko: 3, emPemeliharaan: 3, emRiwayatAwal: null }, 6).h], [-2, 2]);
});
