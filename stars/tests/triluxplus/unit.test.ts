/** Unit test integrasi TRILUX CMMS PLUS (node:test lewat tsx): npm test. HTML di sini tiruan (bukan data asli). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bacaAset, bacaDaftar, bacaIdPustaka, bacaIsiFolder, bacaKalibrasi, bacaPohonFolder, halamanLoginTp, tanggalTp } from "../../src/lib/integrations/triluxplus/parse";
import { pilihKalibrasi } from "../../src/lib/integrations/triluxplus/sertifikat";
import { cekIzinTp, TpDilarang } from "../../src/lib/integrations/triluxplus/client";
import { cocokkanTp } from "../../src/lib/integrations/triluxplus/sync";
import { normKunci } from "../../src/lib/integrations/simgps/normalize";

const BASE = new URL("http://tp.fixture/");
const u = (p: string) => new URL(p.replace(/^\//, ""), BASE);

test("tanggalTp: format TRILUX CMMS PLUS", () => {
  assert.equal(tanggalTp("17-Oct-2026")?.toISOString().slice(0, 10), "2026-10-17");
  assert.equal(tanggalTp("5-Agu-2025")?.toISOString().slice(0, 10), "2025-08-05");
  assert.equal(tanggalTp("2024-02-29")?.toISOString().slice(0, 10), "2024-02-29");
  assert.equal(tanggalTp("31-Feb-2024"), null);
  assert.equal(tanggalTp("-"), null);
});

test("bacaDaftar: id aset unik + total", () => {
  const html = `<div>Menampilkan 1-20 dari 1.317 hasil</div><a href="/info/asset/12">a</a><a href="/info/pemeliharaan/12">b</a><a href='/info/asset/12'>c</a><a href="/info/asset/9">d</a>`;
  assert.deepEqual(bacaDaftar(html), { ids: [12, 9], total: 1317 });
});

test("bacaAset: tabel SN, abaikan profil sidebar", () => {
  const html = `<aside><div class="media-body"><h4>Hello, Petugas</h4></div></aside>
  <div class="panel"><h3 class="panel-title">Bed patient - SN1</h3><div class="media-body"><h4>Bed patient</h4><table><tbody>
  <tr><td>SN</td><td colspan="2">SN-001</td></tr><tr><td>Merk</td><td colspan="2">Merk A</td></tr><tr><td>Tipe</td><td colspan="2">T-1</td></tr>
  <tr><td>Tahun</td><td>2024</td><td>Prodc : 2024</td></tr><tr><td>Lokasi</td><td colspan="2">Kebidanan</td></tr>
  <tr><td rowspan="2">Pelayanan</td><td colspan="2">Instalasi X</td></tr><tr><td colspan="2">Ruang Y</td></tr></tbody></table></div></div>`;
  assert.deepEqual(bacaAset(html), { nama: "Bed patient", nomorSeri: "SN-001", merek: "Merk A", tipe: "T-1", ruangan: "Kebidanan", unitKerja: "Instalasi X", lokasi: "Instalasi X / Ruang Y" });
  assert.equal(bacaAset("<div>tanpa tabel</div>"), null);
});

test("bacaKalibrasi: panel Data Kalibrasi saja", () => {
  const panel = (judul: string, isi: string) => `<div class="panel"><div class="panel-heading"><h5>${judul}</h5></div><div class="panel-body"><table><tbody>${isi}</tbody></table></div></div>`;
  const html = panel("Pemeliharaan Preventif Maintenance", "<tr><td>Preventif</td><td>01-Jan-2026</td><td>OK</td></tr>")
    + panel("Data Kalibrasi", "<tr><td>Kalibrasi</td><td>17-Oct-2026</td><td>LAIK</td><td>Exp : 20-Oct-2027</td></tr><tr><td>Kalibrasi</td><td>14-Oct-2025</td><td>TIDAK LAIK</td><td>-</td></tr>");
  assert.deepEqual(bacaKalibrasi(html), [
    { tanggal: "2026-10-17", hasil: "LAIK", laik: true, berlaku: "2027-10-20" },
    { tanggal: "2025-10-14", hasil: "TIDAK LAIK", laik: false, berlaku: null },
  ]);
  assert.deepEqual(bacaKalibrasi(panel("Data Kalibrasi", "<tr><td>-Tidak ada data kalibrasi-</td></tr>")), []);
});

test("halamanLoginTp", () => {
  assert.equal(halamanLoginTp(`<form id="gs_login_form"><input name="LoginForm[password]"></form>`), true);
  assert.equal(halamanLoginTp("<div>Informasi Asset</div>"), false);
});

test("cekIzinTp: hanya-baca", () => {
  for (const p of ["/inventarisr/list?t=0&InventoryModel_page=3", "/info/asset/320", "/info/pemeliharaan/320", "/site/login"]) cekIzinTp("GET", u(p), BASE);
  cekIzinTp("POST", u("/site/login"), BASE);
  for (const p of ["/storage/default/index", "/storage/folder/view/if/123?id=3&p=0&t=50", "/storages/123/docs/sertifikat/11/a_b.pdf"]) cekIzinTp("GET", u(p), BASE);
  for (const p of ["/notif/readall", "/site/logout", "/lkmain/create_kalibrasi", "/inventaris/controlpanel/320", "/info/asset/abc", "/inventarisr/list?t=0&hapus=1",
    "/storage/file/delete/if/123", "/storage/folder/create/if/123", "/storage/file/upload/if/123", "/storages/123/docs/sertifikat/x.php", "/storage/folder/view/if/123?id=3&aksi=hapus"])
    assert.throws(() => cekIzinTp("GET", u(p), BASE), TpDilarang, p);
  assert.throws(() => cekIzinTp("POST", u("/info/asset/1"), BASE), TpDilarang);
  assert.throws(() => cekIzinTp("GET", new URL("http://lain.fixture/info/asset/1"), BASE), TpDilarang);
});

test("cocokkanTp: nomor seri (+merk), ragu → review", () => {
  const alat = [
    { id: 1, kode: "A1", merek: "Seca", nomorSeri: "sn-1" },
    { id: 2, kode: "A2", merek: "Omron", nomorSeri: "SN 2" }, { id: 3, kode: "A3", merek: "Erka", nomorSeri: "SN-2" },
    { id: 4, kode: "A4", merek: "X", nomorSeri: "D1" }, { id: 5, kode: "A5", merek: "X", nomorSeri: "D1" },
  ];
  const per = new Map<string, typeof alat>();
  for (const a of alat) { const k = normKunci(a.nomorSeri)!; per.set(k, [...(per.get(k) ?? []), a]); }
  const pakai = new Map<number, number>();
  assert.deepEqual(cocokkanTp({ id: 10, nomorSeri: "SN-1", merek: null }, per, pakai), { alatId: 1, status: "MATCHED", metode: "SERIAL", alasan: null });
  assert.equal(cocokkanTp({ id: 11, nomorSeri: "SN-2", merek: "erka" }, per, pakai).alatId, 3);
  assert.equal(cocokkanTp({ id: 12, nomorSeri: "D1", merek: "X" }, per, pakai).status, "PENDING_REVIEW");
  assert.equal(cocokkanTp({ id: 13, nomorSeri: "", merek: "X" }, per, pakai).status, "PENDING_REVIEW");
  assert.match(cocokkanTp({ id: 14, nomorSeri: "sn1", merek: null }, per, pakai).alasan ?? "", /sudah tertaut/);
});

test("Pustaka Digital: pohon folder, isi folder, nomor pustaka", () => {
  const html = `<script>Url_loadcontent='/storage/folder/view/if/777';</script>
    <a href="#" data-id="1" data-level="1" class="j-tree-folder"><i></i><span class="text"> Sertifikat</span></a>
    <a href="#" data-id="2" data-level="2" class="j-tree-node"></a>
    <a href="#" data-id="2"  data-level="2"
       class="j-tree-folder"><i></i><span class="text">  ECG </span></a>
    <a href="#" data-id="3"
       data-level="3" class="j-tree-folder"><span class="text"> 0794-2007 </span></a>
    <a href="#" data-id="6" data-level="2" class="j-tree-folder"><span class="text">Inkubator</span></a>
    <a href="#" data-id="7" data-level="3" class="j-tree-folder"><span class="text">SN7</span></a>`;
  assert.equal(bacaIdPustaka(html), "777");
  assert.deepEqual(bacaPohonFolder(html), [{ id: 3, nama: "0794-2007", induk: "ECG" }, { id: 7, nama: "SN7", induk: "Inkubator" }]);
  const isi = JSON.stringify({ success: true, data: { total: 2, html: `<li><a class="j-item-info j-item-file" data-url="http://tp.fixture/storages/777/docs/sertifikat/1/a.pdf" data-id="242" data-title="1-ECG - 07942007.pdf"><ul><li class="volatile">2025-07-18 02:45:49</li><li class="volatile">File pdf</li></ul></a></li>
    <li><a class="j-item-info j-item-file" data-url="" data-id="9"></a></li>` } });
  assert.deepEqual(bacaIsiFolder(isi), { berkas: [{ id: 242, url: "http://tp.fixture/storages/777/docs/sertifikat/1/a.pdf", judul: "1-ECG - 07942007.pdf", diunggah: "2025-07-18" }], total: 2 });
  assert.throws(() => bacaIsiFolder("<html>"), /bukan JSON/);
  assert.throws(() => bacaIsiFolder(JSON.stringify({ success: false })), /success=false/);
});

test("pilihKalibrasi: terbaru sebelum tanggal unggah, ≤ 18 bulan", () => {
  const k = (s: string) => ({ tanggal: new Date(`${s}T00:00:00+07:00`), s });
  const kal = [k("2023-01-10"), k("2024-09-01"), k("2025-07-10"), k("2025-07-30")];
  assert.equal(pilihKalibrasi(kal, "2025-07-18")?.s, "2025-07-10");
  assert.equal(pilihKalibrasi(kal, "2025-07-25")?.s, "2025-07-30"); // toleransi 7 hari setelah unggah
  assert.equal(pilihKalibrasi([k("2023-01-10")], "2025-07-18"), null);
  assert.equal(pilihKalibrasi(kal, null), null);
});
