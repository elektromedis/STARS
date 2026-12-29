import test from "node:test";
import assert from "node:assert/strict";
import { PINDAI, posisiBilah, susunBilah } from "../../src/lib/emas-bilah";

const href = (x: { href: string }[]) => x.map((i) => i.href);

test("bilah: lima tombol, Pindai di tengah", () => {
  const isi = susunBilah();
  assert.deepEqual(href(isi), ["/imms", "/imms/inventaris", PINDAI, "/imms/notifikasi", "/imms/akun"]);
  assert.deepEqual(posisiBilah(isi, "/imms"), { n: 5, tengah: 2, kini: 0 });
});

test("bilah: nama dan sembunyi mengikuti CMS Tampilan", () => {
  const isi = susunBilah({ "/imms": { label: "Depan" }, "/imms/akun": { label: "  " }, "/imms/inventaris": { sembunyi: true } });
  assert.deepEqual(isi.map((i) => i.label), ["Depan", "Pindai QR", "Notifikasi", "Akun Saya"]);
  assert.equal(posisiBilah(isi, "/imms/akun").tengah, 1);
});

test("bilah: Inventaris dimatikan untuk peran, Pindai ikut hilang", () => {
  const isi = susunBilah(undefined, ["/imms/inventaris"]);
  assert.deepEqual(href(isi), ["/imms", "/imms/notifikasi", "/imms/akun"]);
  assert.equal(posisiBilah(isi, "/imms").tengah, -1);
});

test("bilah: penanda halaman ikut halaman turunan, tidak salah tangkap", () => {
  const isi = susunBilah();
  assert.equal(posisiBilah(isi, "/imms/inventaris/CTH-0001").kini, 1);
  assert.equal(posisiBilah(isi, "/imms/inventaris-lain").kini, -1);
  assert.equal(posisiBilah(isi, "/imms/jadwal").kini, -1);
});
