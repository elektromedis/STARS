import test from "node:test";
import assert from "node:assert/strict";
import { alihDitolak, daftarKabar, dengarKabar, GAGAL, kabarGalat, kabari, PUTUS, SESI_DITOLAK, tujuanAlih, tutupKabar } from "../../src/lib/emas-kabar";
import { pesanKuesioner } from "../../src/app/imms/(app)/kuesioner/pesan";

const alih = (url: string) => Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;push;${url};303;` });

test("notifikasi: tanpa tempat (halaman STARS) diabaikan, di EMAS diantrekan paling banyak 3", () => {
  kabari("ok", "hilang");
  assert.equal(daftarKabar().length, 0);
  let n = 0;
  const lepas = dengarKabar(() => n++);
  for (const t of ["a", "b", "c", "d"]) kabari("ok", t);
  assert.deepEqual(daftarKabar().map((k) => k.teks), ["b", "c", "d"]);
  assert.equal(n, 4);
  const lama = daftarKabar()[0].id;
  kabari("ok", "b"); // teks sama: diganti, bukan ditumpuk
  assert.deepEqual(daftarKabar().map((k) => k.teks), ["c", "d", "b"]);
  assert.notEqual(daftarKabar()[2].id, lama);
  daftarKabar().forEach((k) => tutupKabar(k.id));
  assert.equal(daftarKabar().length, 0);
  kabari("galat", "   ");
  assert.equal(daftarKabar().length, 0);
  lepas();
});

test("notifikasi: pengalihan sesudah simpan = berhasil, pengalihan ke halaman masuk = belum tersimpan", () => {
  assert.equal(tujuanAlih(alih("/imms/keluhan?dibuat=WR-2026-0001")), "/imms/keluhan?dibuat=WR-2026-0001");
  assert.equal(tujuanAlih(new Error("x")), null);
  assert.deepEqual(kabarGalat(alih("/imms/perbaikan/WO-1"), "Dibuka."), { jenis: "ok", teks: "Dibuka." });
  for (const t of ["/imms/login", "/imms/login?tamu=gagal", "/imms/ganti-sandi", "/imms?ditolak=Admin", "/imms?tertutup=1"]) {
    assert.ok(alihDitolak(t), t);
    assert.deepEqual(kabarGalat(alih(t), "Tersimpan."), { jenis: "galat", teks: SESI_DITOLAK });
  }
  assert.ok(!alihDitolak("/imms/penilaian?ok=Terima%20kasih"));
});

test("notifikasi: galat server dan sambungan putus dibedakan, galat milik Next dilewati", () => {
  assert.equal(kabarGalat(Object.assign(new Error("x"), { digest: "123456" }), "")?.teks, GAGAL);
  assert.equal(kabarGalat(new TypeError("Failed to fetch"), "")?.teks, PUTUS);
  assert.equal(kabarGalat({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" }, ""), null);
});

test("kuesioner: pesan di dalam bingkai dibaca sebagai berhasil atau gagal", () => {
  const p = (kelas: string, textContent: string) => ({ classList: { contains: (x: string) => kelas.split(" ").includes(x) }, textContent });
  const d = { querySelectorAll: () => [p("pesan pesan-info", "SUS tersimpan."), p("pesan pesan-galat", "Tanda tangan belum dibuat.")] } as unknown as Document;
  assert.deepEqual(pesanKuesioner(d), [{ jenis: "ok", teks: "SUS tersimpan." }, { jenis: "galat", teks: "Tanda tangan belum dibuat." }]);
});
