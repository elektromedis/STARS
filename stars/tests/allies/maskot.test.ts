/** Maskot ALLIES yang dipilih di CMS Tampilan (tanpa browser). */
import test from "node:test"; import assert from "node:assert/strict";
import { bersihkanCms, CMS_BAWAAN, MASKOT, MASKOT_BAWAAN } from "../../src/lib/emas-cms";
import { bentukMaskot, DIAM, Jiwa, WATAK, tingkahPada, type Suasana, type Tingkah } from "../../src/components/allies/jiwa";
import { PelukisDenyut } from "../../src/components/allies/denyut";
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

for (const [kode, Pelukis] of [["denyut", PelukisDenyut], ["kunang", PelukisKunang], ["orb", PelukisOrb]] as const) test(`${kode}: bermata di setiap suasana`, () => {
  let isi = new Uint8ClampedArray();
  const p = new Pelukis(26, ((w: number, h: number) => ({ width: w, height: h, getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(w * h * 4), width: w }), putImageData: (g: { data: Uint8ClampedArray<ArrayBuffer> }) => { isi = g.data; } }) })) as never);
  const k = new Proxy({}, { get: (_, n) => (/Gradient/.test(String(n)) ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as CanvasRenderingContext2D;
  for (const menyatu of [true, false]) for (const s of ["diam", "kerja", "senang", "bingung", "kaget", "kantuk"] as Suasana[]) {
    const j = new Jiwa();
    for (let i = 0; i < 240; i++) {
      const q = j.maju(1 / 30, s, menyatu, false, kode); if (i % 8 || q.kelopak > 0.6 || q.sipit > 0.5 || Math.cos(q.putar) < 0.5) continue; // saat berputar wajahnya memang membelakangi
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

const SEMUA = [...new Set(Object.values(WATAK).flatMap((w) => [...w.tingkah, w.berhasil, w.gagal]))] as Tingkah[];
test("tiap tingkah berawal dan berakhir di sikap semula, dan geraknya tidak melompat", () => {
  for (const t of SEMUA) for (const arah of [-1, 1]) {
    for (const u of [0, 1]) for (const [n, v] of Object.entries(tingkahPada(t, u, arah))) { const sisa = n === "putar" ? Math.sin(v / 2) : n === "ombak" ? v * (1 - v) : v; assert.ok(Math.abs(sisa) < 0.012, `${t} ${u} ${n}: ${v}`); }
    let lalu = tingkahPada(t, 0, arah);
    for (let i = 1; i <= 90; i++) { const q = tingkahPada(t, i / 90, arah); for (const n of ["naik", "toleh", "miring", "geser", "besar"] as const) assert.ok(Math.abs(q[n] - lalu[n]) < 0.09, `${t} ${i} ${n}`); lalu = q; }
  }
});

test("tiap maskot bertingkah saat menunggu, wataknya berbeda, dan tetap di dalam kanvasnya", () => {
  assert.equal(new Set(Object.values(WATAK).map((w) => w.tingkah.join())).size, 5);
  for (const { kode } of MASKOT) for (const diLogo of [true, false]) {
    const j = new Jiwa(); let mulai = 0, lalu = false, lama = 0;
    for (let i = 0; i < 60 * 90; i++) {
      const q = j.maju(1 / 60, i % 900 < 2 ? "kaget" : "diam", diLogo, false, kode);
      if (j.bertingkah && !lalu) mulai++; lalu = j.bertingkah; lama += +lalu;
      assert.ok(q.naik > -0.75 && q.naik < 0.3 && Math.abs(q.geser) < 0.35 && Math.abs(q.pipih) < 0.3 && Math.abs(q.miring) < 0.6, `${kode} ${i} ${JSON.stringify(q)}`);
    }
    assert.ok(mulai >= (kode === "gilir" && diLogo ? 3 : 8), `${kode} ${diLogo}: ${mulai}`); assert.ok(lama < 60 * 90 * 0.6, "ada jeda di antaranya");
  }
});

test("logo EMAS asli hidup hanya lewat gerak: tidak pernah dipipihkan, dan inti hanya berketuk pada pilihan logo asli", () => {
  for (const { kode } of MASKOT) for (const s of ["diam", "kerja", "senang", "bingung"] as Suasana[]) {
    const j = new Jiwa(); let ketuk = 0;
    for (let i = 0; i < 600; i++) { const q = j.maju(1 / 60, s, true, false, kode); ketuk = Math.max(ketuk, q.ketuk); if (kode === "gilir" && q.asli === 1) assert.deepEqual([q.geser, q.besar, q.ombak, q.ketuk], [0, 0, 0, 0]); }
    assert.equal(ketuk > 0.9, kode === "asli", `${kode} ${s}`);
  }
  assert.ok(!WATAK.asli.tingkah.some((t) => t === "lompat" || t === "geleng"));
  assert.deepEqual([DIAM.geser, DIAM.ombak, DIAM.besar, DIAM.ketuk, DIAM.putar, DIAM.kilap], [0, 0, 0, 0, 0, 0]);
});
