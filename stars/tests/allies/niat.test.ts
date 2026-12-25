import { test } from "node:test";
import assert from "node:assert/strict";
import { calonKode, kenaliNiat, pisahKeluhan } from "../../src/lib/allies-niat";
import { periksaIsian, type IsianDraf } from "../../src/lib/allies-draf-jenis";
import { keEmas } from "../../src/lib/tautan-emas";

const aksi = (q: string) => { const n = kenaliNiat(q); return n?.jenis === "draf" ? n.aksi : n?.jenis === "baca" ? n.fungsi : n?.jenis ?? null; };

test("perintah menjadi draf, pertanyaan menjadi bacaan", () => {
  const harap: Record<string, string | null> = {
    "Lapor infus pump ICU, layar mati": "lapor", "buat laporan kerusakan": "lapor", "Laporan yang belum selesai": "laporan", "ada laporan rusak?": "laporan",
    "Terima laporan WR-2026-0001": "terima", "kirim pesan ke WR-2026-0001: sudah dicek": "pesan", "WR-2026-0001": "laporan",
    "buat perintah kerja EM-ICU-012": "jadwal", "Jadwal 30 hari ke depan": "jadwal", "inspeksi EM-ICU-012": "inspeksi",
    "Usulkan penghapusan EM-ICU-012 karena rusak berat": "penghapusan", "minta 2 tensimeter untuk poli anak": "permintaan",
    "Ringkasan hari ini": "ringkasan", "Tugas saya": "tugas_saya", "Stok yang menipis": "stok", "nilai em belum divalidasi": "nilai_em", "cek EM-ICU-012": "detail_alat", "cari ventilator": "cari_alat",
    "bagaimana cara melapor": null, "Apa saja tahap siklus alat?": null, "Alat mana yang sebaiknya dihapus/diganti?": null, "halo": null, "": null,
  };
  for (const [q, a] of Object.entries(harap)) assert.equal(aksi(q), a, q);
});
test("hapus, validasi, dan persetujuan selalu ditolak", () => {
  for (const q of ["hapus alat EM-1", "tolong hapus semua laporan", "validasi nilai EM", "setujui usulan WO-2026-0001"]) assert.equal(aksi(q), "tolak", q);
});
test("keluhan dan nomor dipisah dari kalimat", () => {
  assert.deepEqual(pisahKeluhan("infus pump ICU, layar mati"), { alat: "infus pump ICU", keluhan: "layar mati" });
  assert.deepEqual(pisahKeluhan("tensimeter igd rusak"), { alat: "tensimeter igd", keluhan: "rusak" });
  assert.deepEqual(calonKode("cek EM-ICU-012, dan WR-2026-0001."), ["EM-ICU-012"]);
  const n = kenaliNiat("minta 2 tensimeter untuk poli anak");
  assert.deepEqual(n?.jenis === "draf" && n.bahan, { jumlah: "2", nama_alat: "tensimeter", uraian: "untuk poli anak" });
});
test("isian dari browser: kolom asing dibuang, pilihan di luar tawaran ditolak", () => {
  const f: IsianDraf[] = [{ nama: "alatId", label: "Alat", tipe: "pilih", nilai: "", wajib: true, pilihan: [{ nilai: "1", label: "A" }] }, { nama: "keluhan", label: "Keluhan", tipe: "panjang", nilai: "x", wajib: true, maks: 5 }];
  assert.deepEqual(periksaIsian(f, { alatId: "1", keluhan: "mati", id: "9" }), { nilai: { alatId: "1", keluhan: "mati" } });
  assert.ok("error" in periksaIsian(f, { alatId: "2" })); assert.ok("error" in periksaIsian(f, {})); assert.ok("error" in periksaIsian(f, { alatId: "1", keluhan: "terlalu panjang" }));
});
test("tautan kartu ALLIES diterjemahkan ke halaman alat EMAS", () => { assert.equal(keEmas("/allies?alat=EM%201#alat"), "/imms/inventaris/EM%201"); });
