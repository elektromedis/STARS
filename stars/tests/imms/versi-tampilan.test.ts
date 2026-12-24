import test from "node:test";
import assert from "node:assert/strict";
import { bersihkanCms, CMS_BAWAAN, VERSI_BAWAAN, VERSI_TAMPILAN, versiBaru } from "../../src/lib/emas-cms";
import { BABAK, BAGIAN, JENDELA_BABAK, judulTenang, KUNCI_GULIR } from "../../src/components/imms/baru/isi";
import { Model } from "../../src/components/imms/baru/model-monitor";

test("versi bawaan 1.1.0, juga untuk CMS lama yang belum punya versi", () => {
  assert.equal(VERSI_BAWAAN, "1.1.0");
  assert.equal(CMS_BAWAAN.tampilan.versi, "1.1.0");
  assert.equal(bersihkanCms({ tampilan: { aksen: "#112233" } }).tampilan.versi, "1.1.0");
  assert.equal(bersihkanCms({ tampilan: { versi: "9.9.9" } }).tampilan.versi, "1.1.0");
});

test("tiap versi bertahan setelah disimpan; isian lain tidak berubah", () => {
  const isi = bersihkanCms({ identitas: { nama: "EMAS" }, tampilan: { aksen: "#112233", animasi: "morph" }, menu: { "/imms/kir": { label: "KIR" } } });
  for (const v of VERSI_TAMPILAN) {
    const hasil = bersihkanCms(JSON.parse(JSON.stringify({ ...isi, tampilan: { ...isi.tampilan, versi: v.kode } })));
    assert.equal(hasil.tampilan.versi, v.kode);
    assert.deepEqual({ ...hasil, tampilan: { ...hasil.tampilan, versi: "x" } }, { ...isi, tampilan: { ...isi.tampilan, versi: "x" } });
  }
  assert.deepEqual(VERSI_TAMPILAN.map((v) => [v.kode, versiBaru(v.kode)]), [["1.1.1", true], ["1.1.0", true], ["1.0.0", false]]);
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
