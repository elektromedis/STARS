/** Gerak pindah tempat tokoh ALLIES di EMAS (tanpa browser). */
import test from "node:test"; import assert from "node:assert/strict";
import { bacaLetak, bingkaiLompat, geserLetak, keLetak, simpanLetak } from "../../src/components/allies/pindah";
import { Jiwa, letakBola, ORBIT_LEPAS, ORBIT_LOGO } from "../../src/components/allies/orb";

const angka = (s: string) => (s.match(/-?[\d.]+/g) ?? []).map(Number);

test("lompatan berangkat dari tempat lama dan berakhir tepat di tempat baru", () => {
  const { bingkai, lama } = bingkaiLompat({ left: 8, top: 5, width: 38, height: 38 }, { left: 140, top: 350, width: 112, height: 112 });
  const awal = angka(bingkai[0].transform), akhir = angka(bingkai[bingkai.length - 1].transform);
  assert.deepEqual(awal.slice(0, 2), [-169, -382]); assert.equal(awal[3], 0.3393);
  assert.deepEqual(akhir.map(Math.abs), [0, 0, 0, 1]); assert.ok(lama >= 540 && lama <= 980);
});

test("lompatan melengkung ke atas, dan aman bila tujuan belum berukuran", () => {
  const { bingkai } = bingkaiLompat({ left: 0, top: 100, width: 40, height: 40 }, { left: 400, top: 100, width: 40, height: 40 });
  assert.ok(angka(bingkai[16].transform)[1] < -80);
  assert.ok(!bingkaiLompat({ left: 0, top: 0, width: 40, height: 40 }, { left: 0, top: 0, width: 0, height: 0 }).bingkai.some((b) => /NaN|Infinity/.test(b.transform)));
});

test("bola orbit tidak pernah keluar dari lintasannya", () => {
  for (const o of [...ORBIT_LOGO, ...ORBIT_LEPAS]) for (let e = 0; e < 40; e += 0.037) {
    const [x, y, z] = letakBola(o, e), k = 6.5 / (6.5 - z), X = x / k, Y = y / k; // buang perspektif, lalu cek persamaan elips lintasannya
    const u = X * Math.cos(o.az) + Y * Math.sin(o.az), v = -X * Math.sin(o.az) + Y * Math.cos(o.az);
    assert.ok(Math.abs((u / o.r) ** 2 + (v / (o.r * Math.cos(o.m))) ** 2 - 1) < 1e-9);
  }
});

test("gerak tetap wajar di setiap suasana, juga setelah jeda panjang", () => {
  const j = new Jiwa();
  for (const s of ["diam", "kerja", "senang", "bingung", "diam"] as const) for (let i = 0; i < 400; i++) {
    const q = j.maju(i === 50 ? 30 : 1 / 60, s);
    assert.ok(Object.values(q).every(Number.isFinite)); assert.ok(Math.abs(q.toleh) < 1 && Math.abs(q.tunduk) < 0.8 && Math.abs(q.miring) < 0.7 && Math.abs(q.naik) < 0.5 && Math.abs(q.pipih) <= 0.09);
  }
});

const layar = (w: number, h: number, isi: Record<string, string> = {}) => {
  const m = new Map(Object.entries(isi));
  Object.assign(globalThis, { window: { innerWidth: w, innerHeight: h }, localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } });
  return m;
};

test("letak tersimpan kembali sama, juga di layar yang ukurannya lain", () => {
  const m = layar(390, 800); simpanLetak(keLetak(195, 600));
  assert.deepEqual(bacaLetak(), { x: 0.5, y: 0.75 }); Object.assign(globalThis, { window: { innerWidth: 800, innerHeight: 390 } }); assert.deepEqual(bacaLetak(), { x: 0.5, y: 0.75 });
  simpanLetak(null); assert.equal(m.size, 0); assert.equal(bacaLetak(), null);
});

test("letak rusak atau di luar layar tidak dipakai mentah", () => {
  for (const isi of ["{", "null", "3", '{"x":"a","y":1}', '{"x":0.5}']) { layar(390, 800, { "allies-letak": isi }); assert.equal(bacaLetak(), null); }
  layar(390, 800, { "allies-letak": '{"x":9,"y":-4}' }); assert.deepEqual(bacaLetak(), { x: 1, y: 0 }); assert.deepEqual(keLetak(-50, 9000), { x: 0, y: 1 });
  Object.assign(globalThis, { localStorage: { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } } });
  assert.equal(bacaLetak(), null); simpanLetak({ x: 0, y: 0 }); simpanLetak(null);
});

test("tombol panah menggeser satu langkah dan berhenti di tepi layar", () => {
  layar(400, 800); const k = { left: 182, top: 382, width: 36, height: 36 };
  assert.deepEqual(geserLetak(k, [1, 0], 24), { x: 224 / 400, y: 0.5 }); assert.deepEqual(geserLetak(k, [0, -1], 24), { x: 0.5, y: 376 / 800 });
  assert.deepEqual(geserLetak({ ...k, left: 4 }, [-1, 0], 64), { x: 28 / 400, y: 0.5 });
});

test("kelopak mata tenang juga di perangkat lambat", () => {
  for (const dt of [1 / 60, 1 / 30, 1 / 20]) {
    const j = new Jiwa(); const x: number[] = [];
    for (let t = 0; t < 2.2; t += dt) x.push(j.maju(dt, "diam").kelopak); // kedipan pertama baru di detik 2,4
    assert.ok(x.every((v) => Math.abs(v - 0.13) < 0.02), `${dt}: ${Math.max(...x)}`);
  }
});
test("lonjakan kelopak mengikuti kedipan, bukan getaran", () => {
  const j = new Jiwa(); let balik = 0, lalu = 0, arah = 0;
  for (let i = 0; i < 200; i++) { const k = j.maju(0.05, "kerja").kelopak, a = Math.sign(+(k - lalu).toFixed(3)); if (a && arah && a !== arah) balik++; if (a) arah = a; lalu = k; }
  assert.ok(balik < 16, String(balik));
});
