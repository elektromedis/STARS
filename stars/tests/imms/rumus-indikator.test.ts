import test from "node:test";
import assert from "node:assert/strict";
import { batasSelesai, downtimePerAlat, fmtDurasiJam, fmtMenit, kepatuhan, menitTanggap, PRIORITAS_WHO, waktuTanggap, type Kerusakan } from "../../src/lib/imms-hitung";
import { angkaRumus, RUMUS_INDIKATOR, type BahanRumus, type KunciRumus } from "../../src/lib/rumus-indikator";

const t = (s: string) => new Date(s + "+07:00"), kini = t("2027-01-20T10:00");
const nilai = (k: KunciRumus) => RUMUS_INDIKATOR.find((r) => r.kunci === k)!.contoh.nilai;
const rusak = (x: Partial<Kerusakan>): Kerusakan => ({ alatId: 1, nama: "Alat", unit: null, lapor: t("2027-01-04T08:00"), analisis: null, mulai: null, selesai: null, prioritas: "Darurat", ...x });

test("lima indikator dijelaskan, tiap hitungan punya contoh dan tiap indikator punya sumber", () => {
  assert.deepEqual(RUMUS_INDIKATOR.map((r) => r.kunci), ["pm", "tanggap", "mttr", "downtime", "tepat"]);
  for (const r of RUMUS_INDIKATOR) { assert.equal(r.contoh.nilai.length, r.rumus.length, r.kunci); assert.ok(r.sumber.length && r.aturan.length, r.kunci); }
});

test("contoh kepatuhan PM sama dengan hitungan EMAS", () => {
  const tempo = t("2027-01-10T08:00"), selesai = (s: string) => ({ jatuhTempo: tempo, tanggalSelesai: t(s), status: "Selesai" });
  const k = kepatuhan([...Array(8).fill(selesai("2027-01-10T15:00")), selesai("2027-01-12T08:00"), { jatuhTempo: tempo, tanggalSelesai: null, status: "Terbuka" }], kini);
  assert.deepEqual(nilai("pm"), [{ a: String(k.tepat), b: String(k.jatuh), hasil: `${k.persen}%` }]);
});

test("contoh waktu tanggap sama dengan hitungan EMAS", () => {
  const w = waktuTanggap([..."05,10,30".split(",").map((m) => rusak({ analisis: t(`2027-01-04T08:${m}`) })), rusak({})], kini);
  assert.deepEqual(nilai("tanggap").map((n) => n.hasil), [fmtMenit(w.rataMenit), `${w.persen}%`]);
  assert.deepEqual([nilai("tanggap")[0].b, nilai("tanggap")[1].a, nilai("tanggap")[1].b], [String(w.dinilai - w.belum), String(w.cepat), String(w.dinilai)]);
});

test("contoh downtime sama dengan hitungan EMAS", () => {
  const d = downtimePerAlat([rusak({ selesai: t("2027-01-05T14:00") })], t("2027-01-01T00:00"), t("2027-02-01T00:00"), kini);
  assert.equal(nilai("downtime")[0].hasil, fmtDurasiJam(d[0].jam));
});

test("batas hari di penjelasan sama dengan batas yang dipakai", () => {
  const teks = RUMUS_INDIKATOR.find((r) => r.kunci === "tepat")!.aturan.join(" ");
  for (const [kunci, kata] of [["Darurat", "darurat"], ["Tinggi", "mendesak"], ["Normal", "rutin"], ["Rendah", "jangka panjang"]]) assert.ok(teks.includes(`${kata} ${PRIORITAS_WHO[kunci].hari} hari`), kunci);
  assert.equal(batasSelesai(t("2027-01-04T08:00"), "Darurat").getTime(), t("2027-01-06T08:00").getTime());
});

const bahan: BahanRumus = {
  patuh: { tepat: 9, jatuh: 12, persen: 75 }, tanggap: { rataMenit: 20, cepat: 1, dinilai: 3, persen: 33 }, korektifSelesai: 2, mttr: 30, tepatWaktu: 50, downtime: 72, perAlat: [1, 2],
  rincian: { menitTanggap: 40, sudahTanggap: 2, jamPerbaikan: 60, tepat: 1, lewatBelumSelesai: 3 },
};
test("angka periode ini memakai pembentuk yang sama; kosong tetap null", () => {
  const a = angkaRumus(bahan);
  assert.deepEqual(a.pm.nilai, [{ a: "9", b: "12", hasil: "75%" }]);
  assert.deepEqual(a.tanggap.nilai, [{ a: "40 menit", b: "2", hasil: "20 menit" }, { a: "1", b: "3", hasil: "33%" }]);
  assert.deepEqual(a.mttr.nilai, [{ a: "60 jam (2,5 hari)", b: "2", hasil: "30 jam" }]);
  assert.match(a.downtime.kalimat!, /2 alat: 72 jam \(3 hari\)/);
  assert.match(a.tepat.kalimat!, /^3 perbaikan lain/);
  const nol = angkaRumus({ patuh: { tepat: 0, jatuh: 0, persen: null }, tanggap: { rataMenit: null, cepat: 0, dinilai: 0, persen: null }, korektifSelesai: 0, mttr: null, tepatWaktu: null, downtime: 0, perAlat: [], rincian: { menitTanggap: 0, sudahTanggap: 0, jamPerbaikan: 0, tepat: 0, lewatBelumSelesai: 0 } });
  assert.deepEqual([nol.pm.nilai, nol.tanggap.nilai, nol.mttr.nilai, nol.tepat.nilai, nol.downtime.kalimat, nol.tepat.kalimat], [[null], [null, null], [null], [null], undefined, undefined]);
  assert.equal(menitTanggap(rusak({})), null);
});
