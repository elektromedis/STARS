/** Uji Presentasi EMAS: susunan milik akun, teks menjadi poin, batas data per akun, dan berkas PowerPoint tanpa nomor pribadi. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, execSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bacaIsiDek, dekBawaan, SLIDE_BAWAAN, skemaDek, uraiTeks } from "../../src/lib/dek-emas";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-pres-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
let prisma: typeof import("../../src/lib/prisma").prisma, srv: typeof import("../../src/lib/profil-server");
before(async () => {
  if (lewati) return;
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma")); srv = await import("../../src/lib/profil-server");
});
after(async () => { if (!lewati) await prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });

test("teks: baris berawalan - menjadi poin, sisanya paragraf", () => {
  assert.deepEqual(uraiTeks("Pembuka\n- satu\n• dua\n\nPenutup"), [{ jenis: "p", isi: "Pembuka" }, { jenis: "ul", isi: ["satu", "dua"] }, { jenis: "p", isi: "Penutup" }]);
  assert.deepEqual(uraiTeks("  \n"), []);
});
test("susunan: rusak kembali ke bawaan, slide bawaan yang hilang ditambahkan lagi", () => {
  for (const x of [null, "{", '{"slide":1}']) assert.deepEqual(bacaIsiDek(x), dekBawaan());
  const d = bacaIsiDek(JSON.stringify({ otomatis: false, slide: [{ id: "s-abcd", tampil: true, judul: "Latar belakang", teks: "" }, { id: "em", tampil: false, judul: "", teks: "" }] }));
  assert.equal(d.otomatis, false); assert.deepEqual(d.slide.slice(0, 2).map((s) => s.id), ["s-abcd", "em"]);
  assert.equal(d.slide.length, SLIDE_BAWAAN.length + 1); assert.equal(d.slide[1].tampil, false);
});
test("susunan salah ditolak", () => {
  const s = (x: object) => ({ id: "em", tampil: true, judul: "", teks: "", ...x });
  for (const slide of [[], [s({ tampil: false })], [s({}), s({})], [s({ id: "asing" })], [s({ id: "s-abcd" })], [s({ judul: "a".repeat(121) })], [s({ teks: "a".repeat(1501) })]]) assert.equal(skemaDek.safeParse({ otomatis: true, slide }).success, false, JSON.stringify(slide).slice(0, 80));
  assert.equal(skemaDek.safeParse(dekBawaan()).success, true);
});
test("isi mengikuti akun: hanya Pengguna ruangan dibatasi unit; Tamu/Dosen tanpa profil", { skip: lewati }, async () => {
  const unit = await prisma.unitKerja.create({ data: { nama: "Unit Uji P", urut: 900 } });
  const buat = (email: string, d: object) => prisma.pengguna.create({ data: { email, nama: email, sandiHash: "x", unitKerjaId: unit.id, ...d } });
  const v = await buat("v.uji", { role: "Pengguna Ruangan" }), t = await buat("t.uji", { peran: "Operator", role: "Elektromedis" }), mati = await buat("m.uji", { aktif: false });
  await prisma.permintaanKerja.create({ data: { nomor: "WR-UJI-1", namaAlat: "Monitor Uji", keluhan: "uji", pelapor: "v", pelaporId: v.id, unitKerjaId: unit.id } as never });
  const a = await srv.profilPresentasi({ id: String(v.id), peran: "Viewer" }), b = await srv.profilPresentasi({ id: String(t.id), peran: "Operator" });
  assert.equal(a?.unitId, unit.id); assert.equal(b?.unitId, null);
  assert.deepEqual(a?.isi.tugas, [{ nomor: "WR-UJI-1", nama: "Monitor Uji", status: "Baru" }]); assert.deepEqual(b?.isi.tugas, []);
  assert.equal(a?.isi.angka.length, 2); assert.equal(b?.isi.angka.length, 4);
  for (const id of [undefined, "tamu", "0", String(mati.id)]) assert.equal(await srv.profilPresentasi({ id, peran: "Viewer" }), null);
});
test("PowerPoint dan PDF: slide tersembunyi dan nomor pribadi tidak ikut", async () => {
  const { pdfEmas, pptxEmas } = await import("../../src/lib/presentasi-berkas");
  const dek = dekBawaan(); dek.slide.find((s) => s.id === "kinerja")!.tampil = false; dek.slide.push({ id: "s-abcd", tampil: true, judul: "Rumusan masalah", teks: "- Poin satu 😀" });
  const d = { waktu: new Date().toISOString(), masuk: true, unit: null, alat: 5, tidakOperasi: 1, kondisi: [["Baik", 4]] as [string, number][], dinilai: 3, program: 2, ambang: 12, jatuhTempo: 1, terlambat: 0, keluhanBaru: 0, woTerbuka: 1,
    kpi: { kepatuhanPm: null, tanggap: "—", tanggapPersen: null, mttr: "—", downtime: "—", tepatWaktu: null, korektif: 0 }, perbaikan: [],
    profil: { nama: "Nama Uji", foto: null, jabatan: null, peran: "Teknisi", ketPeran: "", status: null, unit: "Semua unit", ruangan: "-", pj: [], angka: [{ v: 1, k: "laporan" }], tugas: [], nilai: { nip: "RAHASIANIP", telepon: "RAHASIATLP", noStr: "RAHASIASTR", noSip: "RAHASIASIP", pangkat: null } } };
  const f = join(dir, "a.pptx"); writeFileSync(f, await pptxEmas(d, dek, null));
  const xml = execFileSync("python3", ["-c", "import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1]);n=[x for x in z.namelist() if x.startswith('ppt/slides/slide')];print(len(n));print(''.join(z.read(x).decode() for x in n))", f]).toString();
  assert.equal(xml.split(/\r?\n/)[0], "10");
  const pdf = pdfEmas(d, dek, null).toString("latin1"); // jsPDF tidak memampatkan teks secara bawaan
  assert.equal(pdf.slice(0, 5), "%PDF-"); assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, 10);
  for (const isi of [xml, pdf]) { assert.match(isi, /Rumusan masalah/); assert.match(isi, /Poin satu/); assert.match(isi, /Nama Uji/); assert.doesNotMatch(isi, /RAHASIA|Indikator kinerja/); }
});
