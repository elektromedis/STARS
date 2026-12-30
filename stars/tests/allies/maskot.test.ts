/** Maskot ALLIES yang dipilih di CMS Tampilan (tanpa browser). */
import test from "node:test"; import assert from "node:assert/strict";
import { bersihkanCms, CMS_BAWAAN, MASKOT, MASKOT_BAWAAN } from "../../src/lib/emas-cms";
import { bentukMaskot, DIAM, Jiwa, type Suasana } from "../../src/components/allies/jiwa";
import { PelukisKunang } from "../../src/components/allies/kunang";
import { PelukisOrb } from "../../src/components/allies/orb";

test("CMS lama tanpa pilihan maskot tetap bergantian, dan kode asing ditolak", () => {
  assert.equal(CMS_BAWAAN.tampilan.maskot, "gilir");
  for (const maskot of [undefined, "io", "", 4, "toString"]) assert.equal(bersihkanCms({ tampilan: { maskot } }).tampilan.maskot, MASKOT_BAWAAN);
});

test("tiap maskot bertahan setelah disimpan; versi dan warna tidak berubah", () => {
  const isi = bersihkanCms({ tampilan: { versi: "5.0.0", aksen: "#112233" } });
  for (const m of MASKOT) {
    const { maskot, ...lain } = bersihkanCms(JSON.parse(JSON.stringify({ ...isi, tampilan: { ...isi.tampilan, maskot: m.kode } }))).tampilan, { maskot: _, ...awal } = isi.tampilan;
    assert.equal(maskot, m.kode); assert.deepEqual(lain, awal);
  }
});

test("maskot pilihan tidak pernah berganti rupa sendiri, di logo maupun lepas, dalam tiga menit", () => {
  for (const { kode } of MASKOT) if (kode !== "gilir") for (const diLogo of [true, false]) {
    const j = new Jiwa(), b = bentukMaskot(kode, diLogo, false);
    for (let i = 0; i < 60 * 180; i++) { const q = j.maju(1 / 60, "diam", diLogo, false, kode); assert.equal(q.gulung, b.gulung, kode); assert.equal(q.asli, b.asli, kode); }
  }
});

test("logo asli tidak pernah berwajah; logo bulat berwajah saat disorot atau lepas", () => {
  const akhir = (m: "asli" | "bulat", diLogo: boolean, sorot: boolean) => { const j = new Jiwa(); let q = j.maju(0, "diam", diLogo, sorot, m); for (let i = 0; i < 120; i++) q = j.maju(1 / 60, "diam", diLogo, sorot, m); return q; };
  for (const diLogo of [true, false]) for (const sorot of [true, false]) { assert.equal(akhir("asli", diLogo, sorot).sorot, 0); assert.ok(Math.abs(akhir("bulat", diLogo, sorot).sorot - +(sorot || !diLogo)) < 0.02); }
});

test("berganti maskot saat EMAS terbuka berlangsung halus", () => {
  const j = new Jiwa(); let lalu = j.maju(0, "diam", true, false, "asli");
  for (const m of ["denyut", "bulat", "asli", "gilir"] as const) for (let i = 0; i < 120; i++) { const q = j.maju(1 / 60, "diam", true, false, m); assert.ok(Math.abs(q.gulung - lalu.gulung) < 0.13 && Math.abs(q.asli - lalu.asli) < 0.13, `${m} ${i}`); lalu = q; }
});

for (const [kode, Pelukis] of [["kunang", PelukisKunang], ["orb", PelukisOrb]] as const) test(`${kode}: bermata di setiap suasana`, () => {
  let isi = new Uint8ClampedArray();
  const p = new Pelukis(26, ((w: number, h: number) => ({ width: w, height: h, getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(w * h * 4), width: w }), putImageData: (g: { data: Uint8ClampedArray<ArrayBuffer> }) => { isi = g.data; } }) })) as never);
  const k = new Proxy({}, { get: (_, n) => (/Gradient/.test(String(n)) ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as CanvasRenderingContext2D;
  for (const menyatu of [true, false]) for (const s of ["diam", "kerja", "senang", "bingung", "kaget", "kantuk"] as Suasana[]) {
    const j = new Jiwa();
    for (let i = 0; i < 240; i++) {
      const q = j.maju(1 / 30, s, menyatu, false, kode); if (i % 8 || q.kelopak > 0.6 || q.sipit > 0.5) continue;
      p.lukis(k, 0, 0, 26, q, menyatu, false); let n = 0; for (let a = 0; a < isi.length; a += 4) if (isi[a] > 235 && isi[a + 1] > 245 && isi[a + 2] > 235) n++;
      assert.ok(n > 5, `${s} ${i}: ${n}`);
    }
  }
});

test("aurora Si Orb mengalir di dalam kaca, lebih cepat saat bekerja, dan diam saat gerak dikurangi", () => {
  let isi = new Uint8ClampedArray(), n = 0;
  const p = new PelukisOrb(26, ((w: number, h: number) => ({ width: w, height: h, getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(w * h * 4), width: w }), putImageData: (g: { data: Uint8ClampedArray<ArrayBuffer> }) => { isi = g.data.slice(); n = w; } }) })) as never);
  const k = new Proxy({}, { get: (_, x) => (/Gradient/.test(String(x)) ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as CanvasRenderingContext2D;
  const warna = (alir: number) => { p.lukis(k, 0, 0, 26, { ...DIAM, alir }, false, false); return isi; };
  const beda = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length;
  assert.equal(beda(warna(4), warna(4)), 0); assert.ok(beda(warna(4), warna(7)) > 4); assert.ok(beda(warna(4), warna(4.034)) < 1.5, "satu bingkai tidak melompat");
  for (let i = 0; i < n; i++) for (const a of [i, (n - 1) * n + i, i * n, i * n + n - 1]) assert.equal(isi[a * 4 + 3], 0, "tidak keluar dari kaca");
  const laju = (s: Suasana) => { const j = new Jiwa(); for (let i = 0; i < 120; i++) j.maju(1 / 60, s, false, false, "orb"); const a = j.maju(0, s, false, false, "orb").alir; for (let i = 0; i < 60; i++) j.maju(1 / 60, s, false, false, "orb"); return j.maju(0, s, false, false, "orb").alir - a; };
  assert.ok(laju("kerja") > laju("diam") * 2);
});
