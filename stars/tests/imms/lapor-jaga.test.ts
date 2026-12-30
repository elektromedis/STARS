import { test } from "node:test";
import assert from "node:assert/strict";
import { bolehKe, bolehTinggalkan, jagaLaporan, pindahHalaman } from "../../src/lib/lapor-jaga";

const KINI = "https://contoh.test/imms/lapor?alat=7";

test("hanya alamat halaman lain yang dianggap meninggalkan formulir", () => {
  for (const t of ["/imms", "/imms/riwayat", "/imms/lapor", "/imms/lapor?alat=8", "https://lain.test/imms/lapor?alat=7"]) assert.equal(pindahHalaman(t, KINI), true, t);
  for (const t of ["#ls-judul-1", KINI, "tel:119", "mailto:a@contoh.test"]) assert.equal(pindahHalaman(t, KINI), false, t);
});

/** Peramban tiruan secukupnya: peristiwa asli Node, dengan unsur yang ditekan disisipkan sebagai target. */
function peramban() {
  class Tautan { target = ""; constructor(public href: string, private unduh = false) {} hasAttribute() { return this.unduh; } closest() { return this; } }
  const k = { terisi: true, jawab: false, tanya: 0 }, w = new EventTarget(), navigation = new EventTarget();
  Object.assign(globalThis, { window: Object.assign(w, { navigation, confirm: () => { k.tanya++; return k.jawab; } }), document: { querySelector: () => (k.terisi ? {} : null) }, location: { href: KINI }, HTMLAnchorElement: Tautan });
  const kirim = (ke: EventTarget, jenis: string, isi: object) => { const e = new Event(jenis, { cancelable: true }); for (const [n, v] of Object.entries(isi)) Object.defineProperty(e, n, { value: v }); const sebelum = k.tanya; ke.dispatchEvent(e); return { tanya: k.tanya - sebelum, dicegah: e.defaultPrevented }; };
  const pindai = { closest: () => pindai };
  return {
    k, Tautan,
    klik: (target: object, isi: object = {}) => kirim(w, "click", { target, button: 0, ...isi }), pindai,
    cari: (nilai: string, cocok = true) => kirim(w, "submit", { target: { matches: () => cocok, querySelector: () => ({ value: nilai }) } }),
    riwayat: (isi: object) => kirim(navigation, "navigate", { navigationType: "traverse", destination: { url: "https://contoh.test/imms" }, ...isi }),
    muat: () => kirim(w, "beforeunload", {}).dicegah,
  };
}

test("setuju membuka pemindai tidak mematikan pertanyaan berikutnya, dan tujuan di halaman yang sama tidak ditanya", () => {
  const p = peramban(), lepas = jagaLaporan(); p.k.jawab = true;
  assert.deepEqual(p.klik(p.pindai), { tanya: 1, dicegah: false });
  assert.equal(p.muat(), true);
  const n = p.k.tanya; assert.equal(bolehKe("/imms/lapor?alat=7"), true); assert.equal(p.k.tanya, n);
  p.k.jawab = false; assert.equal(bolehKe("/imms/lapor?alat=8"), false); assert.equal(p.k.tanya, n + 1);
  lepas();
});

test("semua jalan keluar bertanya sekali, dan jawaban tidak menahan halaman", () => {
  const p = peramban(), lepas = jagaLaporan(), tahan = { tanya: 1, dicegah: true }, lewat = { tanya: 0, dicegah: false };
  assert.deepEqual(p.klik(new p.Tautan("https://contoh.test/imms")), tahan);
  assert.deepEqual(p.klik(p.pindai), tahan);
  assert.deepEqual(p.cari("infus"), tahan);
  assert.deepEqual(p.riwayat({}), tahan);
  assert.equal(p.muat(), true);
  // Bukan jalan keluar.
  assert.deepEqual(p.klik(new p.Tautan(KINI)), lewat);
  assert.deepEqual(p.klik(new p.Tautan("https://contoh.test/a.pdf", true)), lewat);
  assert.deepEqual(p.klik(Object.assign(new p.Tautan("https://wa.me/1"), { target: "_blank" })), lewat);
  assert.deepEqual(p.klik(new p.Tautan("https://contoh.test/imms"), { ctrlKey: true }), lewat);
  assert.deepEqual(p.klik({ closest: () => null }), lewat);
  assert.deepEqual(p.cari(" "), lewat); assert.deepEqual(p.cari("teks obrolan", false), lewat);
  assert.deepEqual(p.riwayat({ navigationType: "push" }), lewat);
  assert.deepEqual(p.riwayat({ cancelable: false }), lewat);
  // Formulir kosong atau laporan sudah terkirim.
  p.k.terisi = false;
  assert.deepEqual(p.klik(new p.Tautan("https://contoh.test/imms")), lewat); assert.equal(p.muat(), false); assert.equal(bolehTinggalkan(), true);
  // Sesudah menjawab ya, kepergian yang sama tidak ditanya lagi oleh browser.
  Object.assign(p.k, { terisi: true, jawab: true });
  assert.deepEqual(p.klik(new p.Tautan("https://contoh.test/imms/login")), { tanya: 1, dicegah: false });
  assert.equal(p.muat(), false); assert.deepEqual(p.riwayat({}), lewat);
  lepas(); p.k.jawab = false;
  assert.deepEqual(p.klik(new p.Tautan("https://contoh.test/imms")), lewat);
});
