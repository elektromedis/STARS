/** Unit test rekonsiliasi ASPAK (node:test lewat tsx): npm test. HTML di sini tiruan (bukan data asli). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaRincian, beriKunci, halamanLoginAspak, idRsDariUrl, loginDitolak } from "../../src/lib/integrations/aspak/parse";
import { AspakClient, AspakDilarang, baseAspak, cekIzinAspak } from "../../src/lib/integrations/aspak/client";
import { bedaPasangan, cocokkanAspak } from "../../src/lib/integrations/aspak/cocok";

const BASE = baseAspak("https://aspak.fixture/aplikasi");
const u = (p: string) => new URL(p.replace(/^\//, ""), BASE);

const RINCIAN = `
<h4>Rincian Alat Kesehatan</h4><table><tbody>
<tr><th colspan="4">Nama alat</th><th>No. Seri - Type</th></tr>
<tr class="first-row"><td colspan="13"> Pelayanan Medik dan Keperawatan </td></tr>
<tr class="second-row"><td class="spanner"></td><td colspan="12"> Pelayanan Rawat Jalan </td></tr>
<tr class="third-row"><td class="spanner"></td><td class="spanner"></td><td colspan="11"> Ruangan Klinik Uji </td></tr>
<tr class="data-row j-alat-kategori" data-id="11-102">
  <td class="spanner"></td><td class="spanner"></td><td class="spanner"></td>
  <td>Tensimeter Digital</td><td>S / N : AB-123 <br> Type: E Flex</td><td> ERKA (M) <br> PT. Contoh Medika </td>
  <td>2018</td><td>APBD</td><td>Baik</td><td>&#x2714;</td><td> APBD, Rp.11700000 <br> </td></tr>
<tr class="data-row j-alat-kategori" data-id="12-102">
  <td class="spanner"></td><td class="spanner"></td><td class="spanner"></td>
  <td>Sonde &amp; Kaca</td><td>S / N : BMHP-1 <br> Type: UNKNOWN</td><td> UNKNOWN (M) <br> PT. ABC </td>
  <td>2019</td><td>APBD</td><td>Rusak</td><td></td><td> APBD, Rp.1 </td></tr>
<tr class="data-row j-alat-kategori" data-id="12-102">
  <td class="spanner"></td><td class="spanner"></td><td class="spanner"></td>
  <td>Sonde &amp; Kaca</td><td>S / N : BMHP-1 <br> Type: UNKNOWN</td><td> UNKNOWN (M) <br> PT. ABC </td>
  <td>2019</td><td>APBD</td><td>Rusak</td><td></td><td> APBD, - </td></tr>
</tbody></table>`;

test("bacaRincian: kelompok, ruangan, SN/tipe, merek/distributor, harga", () => {
  const b = bacaRincian(RINCIAN);
  assert.equal(b.length, 3);
  assert.deepEqual(b[0], {
    jenisId: "11-102", kelompok: "Pelayanan Medik dan Keperawatan", pelayanan: "Pelayanan Rawat Jalan", ruangan: "Ruangan Klinik Uji",
    nama: "Tensimeter Digital", nomorSeri: "AB-123", tipe: "E Flex", merek: "ERKA", distributor: "PT. Contoh Medika",
    tahun: 2018, sumberDana: "APBD", kondisi: "Baik", valid: true, harga: 11700000, keterangan: "APBD, Rp.11700000",
  });
  assert.equal(b[1].nama, "Sonde & Kaca");
  assert.equal(b[1].valid, false);
  assert.equal(b[1].harga, 1);
  assert.equal(b[2].harga, null);
});

test("beriKunci: baris identik diberi urutan berbeda", () => {
  const k = beriKunci(bacaRincian(RINCIAN)).map((x) => x.kunci);
  assert.equal(new Set(k).size, 3);
  assert.ok(k[1].endsWith("#1") && k[2].endsWith("#2"));
});

test("deteksi halaman login, login ditolak, id RS", () => {
  assert.ok(halamanLoginAspak(`<input type="password" name='LoginForm[password]'>`));
  assert.ok(!halamanLoginAspak("<a href='/aplikasi/site/logout'>Logout</a>"));
  assert.ok(loginDitolak("<p>Incorrect username or password.</p>"));
  assert.equal(idRsDariUrl("/aplikasi/mapdata/14571"), "14571");
  assert.equal(idRsDariUrl("/aplikasi/mapdata/index"), null);
});

test("baseAspak: buang /site/index dan wajib https", () => {
  assert.equal(baseAspak("https://aspak.kemkes.go.id/aplikasi/site/index").href, "https://aspak.kemkes.go.id/aplikasi/");
  assert.equal(baseAspak(undefined).href, "https://aspak.kemkes.go.id/aplikasi/");
  assert.throws(() => baseAspak("http://aspak.kemkes.go.id/aplikasi"));
});

test("cekIzinAspak: hanya login + halaman baca", () => {
  cekIzinAspak("POST", u("site/index?rid=p"), BASE);
  cekIzinAspak("GET", u("site/index"), BASE);
  cekIzinAspak("GET", u("mapdata/index"), BASE);
  cekIzinAspak("GET", u("mapdata/14571"), BASE);
  cekIzinAspak("GET", u("mapdata/xload/14571?tag=rincian"), BASE);
  cekIzinAspak("GET", u("site/logout"), BASE);
  for (const [m, p] of [["GET", "mapdata/xload/14571?tag=umum"], ["POST", "nualatrs/add"], ["GET", "nualatrs/delete?id=1"], ["POST", "nualatrs/update"], ["GET", "masterrs/14571"], ["POST", "mapdata/14571"], ["GET", "site/index?x=1"]] as const)
    assert.throws(() => cekIzinAspak(m, u(p), BASE), AspakDilarang, `${m} ${p}`);
  assert.throws(() => cekIzinAspak("GET", new URL("https://lain.fixture/aplikasi/site/index"), BASE), AspakDilarang);
  assert.throws(() => cekIzinAspak("GET", new URL("https://aspak.fixture/monitoring"), BASE), AspakDilarang);
});

test("AspakClient: login, baca rincian, logout — tanpa POST lain", async () => {
  const jejak: string[] = [];
  const fetchFn = (async (input: URL | string, init?: RequestInit) => {
    const url = new URL(String(input)); const m = init?.method ?? "GET"; jejak.push(`${m} ${url.pathname}${url.search}`);
    const h = (status: number, body: string, extra: Record<string, string> = {}) => new Response(body, { status, headers: { "set-cookie": "PHPSESSID=abc; path=/", ...extra } });
    if (url.pathname.endsWith("/site/index") && m === "GET") return h(200, `<input name='LoginForm[password]'>`);
    if (url.pathname.endsWith("/site/index") && m === "POST") return h(200, "<a href='/aplikasi/site/logout'>Logout</a>");
    if (url.pathname.endsWith("/mapdata/index")) return h(302, "", { location: "/aplikasi/mapdata/777" });
    if (url.pathname.endsWith("/mapdata/777")) return h(200, "<h4>Detail Data</h4>");
    if (url.pathname.endsWith("/mapdata/xload/777")) { assert.equal(new Headers(init?.headers).get("x-requested-with"), "XMLHttpRequest"); return h(200, RINCIAN); }
    if (url.pathname.endsWith("/site/logout")) return h(302, "", { location: "/aplikasi/site/index" });
    return h(404, "");
  }) as typeof fetch;
  const k = new AspakClient({ baseUrl: "https://aspak.fixture/aplikasi", username: "u", password: "p", jedaMs: 0, fetchFn });
  assert.equal(bacaRincian(await k.rincianAlat()).length, 3);
  await k.logout();
  assert.deepEqual(jejak.filter((j) => j.startsWith("POST")), ["POST /aplikasi/site/index?rid=p"]);
  assert.ok(jejak.includes("GET /aplikasi/mapdata/xload/777?tag=rincian"));
});

test("AspakClient: login ditolak → berhenti, tidak diulang", async () => {
  let post = 0;
  const fetchFn = (async (input: URL | string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "POST") { post++; return new Response("Incorrect username or password.", { status: 200 }); }
    return new Response("<input name='LoginForm[password]'>", { status: 200 });
  }) as typeof fetch;
  const k = new AspakClient({ baseUrl: "https://aspak.fixture/aplikasi", username: "u", password: "salah", jedaMs: 0, fetchFn });
  await assert.rejects(() => k.rincianAlat(), /ditolak/);
  assert.equal(post, 1);
});

const alat = (id: number, o: Partial<{ nama: string; merek: string; model: string; nomorSeri: string; tahunPerolehan: number; hargaPerolehan: number }>) =>
  ({ id, nama: o.nama ?? "", merek: o.merek ?? null, model: o.model ?? null, nomorSeri: o.nomorSeri ?? null, tahunPerolehan: o.tahunPerolehan ?? null, hargaPerolehan: o.hargaPerolehan ?? null });
const asp = (o: Partial<{ nama: string; nomorSeri: string; tipe: string; merek: string; tahun: number; harga: number }>) =>
  ({ nama: o.nama ?? "", nomorSeri: o.nomorSeri ?? null, tipe: o.tipe ?? null, merek: o.merek ?? null, tahun: o.tahun ?? null, harga: o.harga ?? null });

test("cocokkanAspak: nomor seri, nama beda → perlu cek, atribut, BMHP tidak dicocokkan lewat SN", () => {
  const S = [
    alat(1, { nama: "Tensimeter Digital", nomorSeri: "ab 123", merek: "ERKA", tahunPerolehan: 2018 }),
    alat(2, { nama: "Refrigerator Rumah Tangga", nomorSeri: "90801766" }),
    alat(3, { nama: "Syringe Pump", merek: "Terumo", model: "TE-331", tahunPerolehan: 2020, hargaPerolehan: 25_000_000 }),
    alat(4, { nama: "Sonde", nomorSeri: "BMHP-1" }),
  ];
  const A = [
    asp({ nama: "Tensimeter Digital", nomorSeri: "AB-123", merek: "ERKA", tahun: 2018 }),
    asp({ nama: "Laboratory Grade Specimen", nomorSeri: "90801766" }),
    asp({ nama: "Syringe Pump", nomorSeri: "XX", tipe: "TE 331", merek: "TERUMO", tahun: 2020, harga: 25_000_000 }),
    asp({ nama: "Sonde", nomorSeri: "BMHP-1" }),
    asp({ nama: "Ventilator", nomorSeri: "ZZZ999" }),
  ];
  const h = cocokkanAspak(A, S);
  assert.deepEqual(h.get(0), { alatId: 1, status: "COCOK", metode: "NOMOR_SERI", skor: h.get(0)!.skor });
  assert.equal(h.get(1)?.status, "PERLU_CEK");
  assert.equal(h.get(2)?.alatId, 3);
  assert.equal(h.get(2)?.metode, "ATRIBUT");
  assert.equal(h.get(2)?.status, "COCOK");
  assert.equal(h.get(3), undefined, "SN BMHP tidak dipakai untuk mencocokkan");
  assert.equal(h.get(4), undefined);
});

test("cocokkanAspak: satu alat STARS hanya untuk satu baris ASPAK", () => {
  const S = [alat(1, { nama: "Nebulizer", nomorSeri: "NEB-1" })];
  const A = [asp({ nama: "Nebulizer", nomorSeri: "NEB-1" }), asp({ nama: "Nebulizer", nomorSeri: "neb 1" })];
  const h = cocokkanAspak(A, S);
  assert.equal([...h.values()].filter((x) => x.alatId === 1).length, 1);
});

test("bedaPasangan", () => {
  assert.deepEqual(bedaPasangan({ tahun: 2019, harga: 100, kondisi: "Rusak" }, { tahunPerolehan: 2018, hargaPerolehan: 200, aktif: false }), ["tahun beda", "harga beda", "STARS nonaktif", "ASPAK: Rusak"]);
  assert.deepEqual(bedaPasangan({ tahun: 2019, harga: 100, kondisi: "Baik" }, { tahunPerolehan: null, hargaPerolehan: null, aktif: true }), ["tahun kosong di STARS", "harga kosong di STARS"]);
  assert.deepEqual(bedaPasangan({ tahun: 2019, harga: 100, kondisi: "Baik" }, { tahunPerolehan: 2019, hargaPerolehan: 100.5, aktif: true }), []);
});
