/** Unit test tahap 2 ASPAK (isi alat): npm test. HTML di sini tiruan (bukan data asli). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaAuthoring, bacaPohonRuang, bacaUnitRuang } from "../../src/lib/integrations/aspak/parse";
import { AspakClient, AspakDilarang, baseAspak, cekIzinAspak } from "../../src/lib/integrations/aspak/client";
import { bentukIsian, isianDariAlat, kodeKondisi, kodePendanaan, periksaAlat, type AlatKirim } from "../../src/lib/integrations/aspak/tulis";

const BASE = baseAspak("https://aspak.fixture/aplikasi");
const u = (p: string) => new URL(p.replace(/^\//, ""), BASE);

test("cekIzinAspak: halaman Input Data boleh dibaca; tambah alat hanya bila tulis; ubah/hapus selalu ditolak", () => {
  cekIzinAspak("GET", u("nualatrs/index?0=%2Fnualatrs%2Findex&if=1"), BASE);
  cekIzinAspak("GET", u("nualatrs/index/623?if=1"), BASE);
  cekIzinAspak("GET", u("nualatrs/authoring/623?ida=1705&ju=1&if=1&idroom=9"), BASE);
  assert.throws(() => cekIzinAspak("POST", u("nualatrs/add?if=1"), BASE), AspakDilarang);
  cekIzinAspak("POST", u("nualatrs/add?if=1"), BASE, true);
  for (const [m, p] of [["POST", "nualatrs/update?if=1"], ["POST", "nualatrs/delete?if=1"], ["POST", "nualatrs/setroom"], ["POST", "nualatrs/notavailable?if=1"], ["GET", "nualatrs/delete?id=1"], ["POST", "nualatrs/add?if=1&x=2"], ["GET", "nualatrs/loaddata?if=1"]] as const)
    assert.throws(() => cekIzinAspak(m, u(p), BASE, true), AspakDilarang, `${m} ${p}`);
});

const POHON = `
<h5 href="#abc" title=" Pelayanan Medik dan Keperawatan" class="ellipsis">x</h5>
<a href="#def" class="j-tree-node-active" > <i></i> Pelayanan Rawat Jalan </a>
<ul><li class=" nav-item is-sub p0
   "> <a  href="/aplikasi/nualatrs/index/102?if=777" style=""> Ruangan Klinik Uji </a></li>
<li class=" nav-item is-sub p0 disabled"> <a  href="/aplikasi/nualatrs/index/103?if=777"> Ruang Belum Aktif &amp; Lain </a></li></ul>
<h5 title="Penunjang">y</h5><a href="#d" class="j-tree-node-active">CSSD</a>
<li class="nav-item is-sub p0"><a href="/aplikasi/nualatrs/index/1207?if=777">KM/WC</a></li>`;

test("bacaPohonRuang: kelompok › pelayanan › ruang, ruang disabled = belum aktif", () => {
  const p = bacaPohonRuang(POHON);
  assert.deepEqual(p, [
    { idKategori: 102, nama: "Ruangan Klinik Uji", pelayanan: "Pelayanan Rawat Jalan", kelompok: "Pelayanan Medik dan Keperawatan", aktif: true },
    { idKategori: 103, nama: "Ruang Belum Aktif & Lain", pelayanan: "Pelayanan Rawat Jalan", kelompok: "Pelayanan Medik dan Keperawatan", aktif: false },
    { idKategori: 1207, nama: "KM/WC", pelayanan: "CSSD", kelompok: "Penunjang", aktif: true },
  ]);
});

test("bacaUnitRuang + bacaAuthoring", () => {
  const ruang = `<ul class="nav nav-pills"><li class="nav-item active"><a class="nav-link"
     href="/aplikasi/nualatrs/index/623?if=777&idroom=976400"
     title="2018"> 1 </a></li><li><a class="nav-link" href="/aplikasi/nualatrs/index/623?if=777&idroom=976401" title="2020"> 2 </a></li></ul>`;
  assert.deepEqual(bacaUnitRuang(ruang, 623), [{ idRuangan: 976400, label: "1 (2018)" }, { idRuangan: 976401, label: "2 (2020)" }]);
  assert.deepEqual(bacaUnitRuang(`<tr class="j-add-lainya" data-if="777" data-ik="623" data-idroom="5"></tr>`, 623), [{ idRuangan: 5, label: "" }]);
  const auth = `<tr class="j-alat-row j-data-row" data-id="1"><td class="tx-left" data-field="no_seri" data-value="ETA - 0441"> x</td></tr>
    <tr class="j-add-row" data-ida="1705" data-if="777" data-ik="623" data-idroom="976400" data-title="Termometer" data-img="/x.png" data-kfa-code="82000820" data-umur="">`;
  assert.deepEqual(bacaAuthoring(auth), { nomorSeri: ["ETA - 0441"], kfa: "82000820" });
});

test("kodePendanaan & kodeKondisi", () => {
  const p: [string | null, number | null][] = [["APBD", 1], ["DAK", 6], ["HIBAH/PEMBERIAN", 2], ["Hibah", 2], ["BLU/SWADANA", 4], ["KSO/PINJAMAN", 3], ["APBN", 0], ["Swasta/Swadana", 8], ["JKN", 5], ["BUILT IN ALAT", null], ["-", null], [null, null], ["entah", null]];
  for (const [v, k] of p) assert.equal(kodePendanaan(v), k, String(v));
  assert.equal(kodeKondisi("Baik", "Beroperasi"), 1);
  assert.equal(kodeKondisi("Rusak Ringan", "Beroperasi"), 0);
  assert.equal(kodeKondisi("Baik", "Tidak beroperasi"), 2);
  assert.equal(kodeKondisi("Afkir", null), null);
});

const ALAT: AlatKirim = { id: 667, kode: "1376-03", nama: "Clinical IR Thermometer", merek: "Icare", model: "Forehead Thermometer", nomorSeri: "2019-04-09-3", tahunPerolehan: 2019, hargaPerolehan: 364000, kondisi: "Baik", statusOperasi: "Beroperasi", pendanaan: "APBD", distributor: "SEKARGUNA MEDIKA", aktif: true, kodeAspak: "20902055" };
const SIAP = { ruang: { idKategori: 623, aktif: true }, jenis: { idAlat: 1705 } };

test("periksaAlat: siap vs. masalah", () => {
  assert.deepEqual(periksaAlat(ALAT, SIAP), []);
  assert.deepEqual(periksaAlat(ALAT, { ...SIAP, produk: 2, daya: 1 }), []);
  assert.deepEqual(periksaAlat(ALAT, { ...SIAP, produk: null, daya: null }), ["pilih produk dalam/luar negeri", "pilih sumber daya listrik"]);
  const m = periksaAlat({ ...ALAT, nomorSeri: "", hargaPerolehan: 1, pendanaan: "BUILT IN ALAT", merek: null }, { ruang: null, jenis: null, snGandaStars: true, sudahTerkirim: true });
  for (const x of ["sudah dikirim", "ruangan STARS belum dipadankan", "jenis alat ASPAK untuk kode 20902055", "nomor seri kosong", "nomor seri ganda", "merek kosong", "harga perolehan", "sumber dana \"BUILT IN ALAT\""])
    assert.ok(m.some((y) => y.includes(x)), x);
  assert.ok(periksaAlat(ALAT, { ...SIAP, ruang: { idKategori: 1, aktif: false } }).some((y) => y.includes("belum diaktifkan")));
  assert.ok(periksaAlat(ALAT, { ...SIAP, snDiAspak: true }).includes("nomor seri sudah ada di ASPAK"));
});

test("bentukIsian: sama dengan kiriman uji tahap 1 (dua awalan model, harga mentah, keterangan asal)", () => {
  const b = bentukIsian(isianDariAlat(ALAT, { idRs: "14571", idKategori: 623, idRuangan: 976400, idAlat: 1705, kfa: "82000820", produk: 2, daya: 1 }));
  const g = (k: string) => [b.get(`StoFileModel[${k}]`), b.get(`AspakRsAlatModel[${k}]`)];
  assert.deepEqual(g("id_alat"), ["1705", "1705"]);
  assert.deepEqual(g("id_kategori"), ["623", "623"]);
  assert.deepEqual(g("id_ruangan"), ["976400", "976400"]);
  assert.deepEqual(g("no_seri"), ["2019-04-09-3", "2019-04-09-3"]);
  assert.deepEqual(g("merk"), ["Icare", "Icare"]);
  assert.deepEqual(g("tipe"), ["Forehead Thermometer", "Forehead Thermometer"]);
  assert.deepEqual(g("harga"), ["364000", "364000"]);
  assert.deepEqual(g("pendanaan"), ["1", "1"]);
  assert.deepEqual(g("berfungsi"), ["1", "1"]);
  assert.deepEqual(g("produk"), ["2", "2"]);
  assert.deepEqual(g("power_jenis"), ["1", "1"]);
  assert.deepEqual(g("kfa_code"), ["82000820", "82000820"]);
  assert.deepEqual(g("keterangan"), ["STARS 1376-03", "STARS 1376-03"]);
  assert.equal(b.get("StoFileModel[id_owner]"), "14571");
  assert.equal(b.get("StoFileModel[ruangan]"), "default");
  assert.equal(isianDariAlat({ ...ALAT, distributor: "Tidak Diketahui" }, { idRs: "1", idKategori: 1, idRuangan: 1, idAlat: 1, kfa: null, produk: 1, daya: 0 }).vendor, "");
});

test("AspakClient.tambahAlat: hanya bila tulis, tunduk batas, baca jawaban JSON", async () => {
  const post: string[] = [];
  const fetchFn = (async (input: URL | string, init?: RequestInit) => {
    const url = new URL(String(input)); const m = init?.method ?? "GET";
    const h = (status: number, body: string, extra: Record<string, string> = {}) => new Response(body, { status, headers: { "set-cookie": "PHPSESSID=abc; path=/", ...extra } });
    if (m === "POST") post.push(url.pathname + url.search);
    if (url.pathname.endsWith("/site/index") && m === "GET") return h(200, `<input name='LoginForm[password]'>`);
    if (url.pathname.endsWith("/site/index")) return h(200, "ok");
    if (url.protocol !== "https:") throw new Error("permintaan http!");
    if (url.pathname.endsWith("/mapdata/index")) return h(302, "", { location: "http://aspak.fixture/aplikasi/mapdata/777" });
    if (url.pathname.endsWith("/mapdata/777")) return h(200, "<h4>Detail</h4>");
    if (url.pathname.endsWith("/nualatrs/add")) { assert.equal(new Headers(init?.headers).get("x-requested-with"), "XMLHttpRequest"); return h(200, JSON.stringify({ status: true, data: { ida: "1705", jumlah: 2 } })); }
    return h(404, "");
  }) as typeof fetch;
  const baca = new AspakClient({ baseUrl: "https://aspak.fixture/aplikasi", username: "u", password: "p", jedaMs: 0, fetchFn });
  await assert.rejects(() => baca.tambahAlat(new URLSearchParams(), 623), AspakDilarang);
  const k = new AspakClient({ baseUrl: "https://aspak.fixture/aplikasi", username: "u", password: "p", jedaMs: 0, fetchFn, tulis: true, batasTulis: 1 });
  assert.deepEqual(await k.tambahAlat(new URLSearchParams({ a: "1" }), 623), { ok: true, pesan: "diterima ASPAK", jumlah: 2 });
  await assert.rejects(() => k.tambahAlat(new URLSearchParams(), 623), /Batas kiriman/);
  assert.deepEqual(post, ["/aplikasi/site/index?rid=p", "/aplikasi/nualatrs/add?if=777"]);
});

test("AspakClient.dariEnv: tulis ditolak bila ASPAK_TULIS_AKTIF bukan true", () => {
  const lama = { ...process.env };
  try {
    process.env.ASPAK_USERNAME = "u"; process.env.ASPAK_PASSWORD = "p"; process.env.ASPAK_TULIS_AKTIF = "false";
    assert.throws(() => AspakClient.dariEnv(undefined, { batas: 1 }), AspakDilarang);
    process.env.ASPAK_TULIS_AKTIF = "true";
    assert.ok(AspakClient.dariEnv(undefined, { batas: 1 }));
  } finally { process.env = lama; }
});
