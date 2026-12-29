/** Gerak pindah tempat tokoh ALLIES di EMAS (tanpa browser). */
import test from "node:test"; import assert from "node:assert/strict";
import { bacaLetak, bingkaiLompat, geserLetak, keLetak, simpanLetak } from "../../src/components/allies/pindah";
import { BADAN, PelukisDenyut } from "../../src/components/allies/denyut";
import { DIAM, GILIR, Jiwa, type Suasana } from "../../src/components/allies/jiwa";
import { INTI, TEPI_INTI } from "../../src/components/imms/atom";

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

/** Kanvas tiruan: hanya mencatat gambar terakhir yang ditulis pelukis. */
function pelukis(r: number) {
  let isi = { data: new Uint8ClampedArray(), width: 0 };
  const p = new PelukisDenyut(r, ((w: number, h: number) => ({ width: w, height: h, getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(w * h * 4), width: w }), putImageData: (g: typeof isi) => { isi = g; } }) })) as never);
  const k = new Proxy({}, { get: (_, n) => (/Gradient/.test(String(n)) ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as CanvasRenderingContext2D;
  return (s: ReturnType<Jiwa["maju"]>, menyatu: boolean, terbang = false) => { p.lukis(k, 0, 0, r, s, menyatu, false, true, terbang); return isi; };
}
/** Banyaknya piksel mata yang menyala. */
const mata = (d: Uint8ClampedArray) => { let n = 0; for (let a = 0; a < d.length; a += 4) if (d[a] > 235 && d[a + 1] > 250 && d[a + 2] > 250) n++; return n; };
test("pita Si Denyut tidak pernah terpotong tepi kanvas, dan matanya selalu ada", () => {
  for (const menyatu of [true, false]) for (const s of ["diam", "kerja", "senang", "bingung", "kaget", "kantuk"] as Suasana[]) {
    const lukis = pelukis(26), j = new Jiwa();
    for (let i = 0; i < 240; i++) {
      const q = j.maju(1 / 30, s, menyatu, true); if (i % 8) continue;
      const { data, width: n } = lukis(q, menyatu, s === "kaget"); let tepi = 0; const putih = mata(data);
      for (let a = 0; a < n; a++) tepi = Math.max(tepi, data[a * 4 + 3], data[((n - 1) * n + a) * 4 + 3], data[a * n * 4 + 3], data[(a * n + n - 1) * 4 + 3]);
      assert.equal(tepi, 0, `${s} ${i}`); if (q.kelopak < 0.6 && q.sipit < 0.5) assert.ok(putih > 5, `${s} ${i}: ${putih}`);
    }
  }
});

test("kedua mata tetap utuh saat ALLIES menoleh sejauh apa pun ia biasa menoleh", () => {
  for (const menyatu of [true, false]) {
    const lukis = pelukis(66), lurus = mata(lukis({ ...DIAM, toleh: 0, gulung: +menyatu, sorot: +menyatu }, menyatu).data);
    for (const toleh of [-0.6, -0.4, 0.4, 0.6]) { const n = mata(lukis({ ...DIAM, toleh, tunduk: toleh / 3, miring: toleh / 3, gulung: +menyatu, sorot: +menyatu }, menyatu).data); assert.ok(n > lurus * 0.85, `${menyatu} ${toleh}: ${n} dari ${lurus}`); }
  }
});

test("di logo ALLIES bulat; lepas dari logo ia terbentang halus, lalu menggulung lagi", () => {
  const lukis = pelukis(26), j = new Jiwa(); assert.equal(j.maju(0, "diam", true).gulung, 1); const giliranAllies = (q: ReturnType<Jiwa["maju"]>) => ({ ...q, asli: 0 }); // langsung bulat, tanpa animasi saat halaman dibuka
  const kotak = (d: Uint8ClampedArray, n: number) => { let a = n, b = 0, c = n, e = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) { const p = (i - 3) / 4, x = p % n, y = (p - x) / n; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); } return [b - a + 1, e - c + 1]; };
  const bulat = lukis(giliranAllies(j.maju(0, "diam", true)), true), [l, t] = kotak(bulat.data, bulat.width); assert.ok(Math.abs(l - t) <= 2, `${l} x ${t}`);
  const inti = ((2 * INTI + TEPI_INTI) / 100 / BADAN) * 26; assert.ok(l >= inti - 1 && l <= inti * 1.1 + 1, `${l}, inti logo ${inti}`); // sebesar inti logo asli, berdenyut paling banyak 10%
  for (const keLogo of [false, true]) {
    let lalu = keLogo ? 0 : 1, lebarLalu = 0;
    for (let i = 0; i < 60; i++) {
      const q = giliranAllies(j.maju(1 / 60, "diam", keLogo)), g = lukis(q, keLogo, true), [lebar] = kotak(g.data, g.width);
      assert.ok(Math.abs(q.gulung - lalu) < 0.12, `${i}: ${lalu} ke ${q.gulung}`); if (i) assert.ok(Math.abs(lebar - lebarLalu) < 12, `${i}: ${lebarLalu} ke ${lebar}`); lalu = q.gulung; lebarLalu = lebar;
    }
    assert.ok(Math.abs(lalu - +keLogo) < 0.01); assert.ok(keLogo ? lebarLalu < 28 : lebarLalu > 60);
  }
});

test("di logo, inti asli dan ALLIES bergantian dengan lembut dan masing-masing bertahan", () => {
  const j = new Jiwa(); assert.equal(j.maju(0, "diam", true).asli, 1); // dibuka dengan logo asli
  let lalu = 1, tahan = 0, ganti = 0, terpendek = 99, lonjakan = 0;
  for (let i = 0; i < 60 * 60; i++) {
    const { asli } = j.maju(1 / 60, "diam", true); lonjakan = Math.max(lonjakan, Math.abs(asli - lalu));
    if (asli === lalu) tahan++; else { if (tahan > 1) { if (ganti++) terpendek = Math.min(terpendek, tahan / 60); } tahan = 0; }
    lalu = asli;
  }
  assert.ok(ganti >= 8 && ganti <= 13, `${ganti} pergantian semenit`); assert.ok(terpendek > 3, `${terpendek} detik`); assert.ok(lonjakan < 0.03, `lonjakan ${lonjakan}`);
});

test("di logo ia sesekali mekar jadi pita bermata, sebentar, lalu bulat lagi sebelum logo asli kembali", () => {
  const j = new Jiwa(); let lalu = 1, mulai = -1, lama = 0, tampil = 0, terpejam = 0; const mekar: number[] = [];
  for (let i = 0; i < 60 * 180; i++) {
    const q = j.maju(1 / 60, "diam", true); assert.ok(Math.abs(q.gulung - lalu) < 0.12); lalu = q.gulung;
    if (q.gulung < 0.97) assert.equal(q.asli, 0, `detik ${i / 60}`); // tidak pernah bertumpuk dengan inti asli
    if (q.gulung < 0.5) { if (mulai < 0) { mulai = i; mekar.push(i / 60); } lama = Math.max(lama, (i - mulai) / 60); tampil++; if (q.kelopak > 0.35) terpejam++; } else mulai = -1;
  }
  assert.ok(mekar.length >= 4 && mekar.length <= 6 && mekar[0] > 5 && mekar[0] < 9, mekar.join()); for (let i = 1; i < mekar.length; i++) assert.ok(mekar[i] - mekar[i - 1] > 30, mekar.join()); assert.ok(lama > 3.5 && lama < 7, `${lama} detik`); assert.ok(terpejam / tampil < 0.25, `terpejam ${terpejam} dari ${tampil}`); // bangun, bukan mengantuk
});

test("saat disorot, bekerja, atau lepas dari logo ia langsung jadi ALLIES, dan sepulangnya ALLIES tampil dulu", () => {
  for (const [s, diLogo, sorot] of [["diam", true, true], ["kerja", true, false], ["diam", false, false]] as [Suasana, boolean, boolean][]) {
    const j = new Jiwa(); j.maju(1 / 60, "diam", true);
    let k = j.maju(1 / 60, s, diLogo, sorot); for (let i = 0; i < 15; i++) k = j.maju(1 / 60, s, diLogo, sorot);
    assert.equal(k.asli, 0); for (let i = 0; i < 1200; i++) assert.equal(j.maju(1 / 60, s, diLogo, sorot).asli, 0);
    for (let i = 0; i < 60 * 3; i++) assert.equal(j.maju(1 / 60, "diam", true).asli, 0);
    let muncul = 0; for (let i = 0; i < 60 * GILIR.detak; i++) muncul = Math.max(muncul, j.maju(1 / 60, "diam", true).asli); assert.equal(muncul, 1);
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
