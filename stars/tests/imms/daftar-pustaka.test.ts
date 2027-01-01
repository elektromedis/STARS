import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { DAFTAR_PUSTAKA, DICEK, semuaPustaka } from "../../src/lib/daftar-pustaka";
import { BAB } from "../../src/lib/pedoman-emas/isi";

const baca = (f: string) => readFileSync(join("src", f), "utf8");
const isiFolder = (f: string): string[] => readdirSync(join("src", f), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? isiFolder(`${f}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${f}/${e.name}`] : []));

test("setiap rujukan di daftar pustaka benar-benar dipakai kode EMAS", () => {
  for (const p of semuaPustaka()) {
    assert.ok(p.bukti.length && p.dipakai.length, p.id);
    for (const b of p.bukti) { assert.ok(existsSync(join("src", b.berkas)), `${p.id}: ${b.berkas} tidak ada`); assert.ok(baca(b.berkas).includes(b.teks), `${p.id}: "${b.teks}" tidak ada lagi di ${b.berkas}`); }
  }
});

test("peraturan yang disebut berkas EMAS sudah terdaftar", () => {
  const daftar = new Set(semuaPustaka().flatMap((p) => [...p.singkat.matchAll(/^(\w+) (\d+)\/(\d{4})$/g)].map((m) => m.slice(1).join(" "))));
  // Dari pedoman: semua berkas yang dijelaskan bab, ditambah folder EMAS dan jawaban ALLIES.
  const berkas = new Set([...BAB.flatMap((b) => b.sumber.flatMap((s) => (s.endsWith("/") ? isiFolder(s.slice(0, -1)) : [s]))), ...["app/imms", "components/imms", "components/allies"].flatMap(isiFolder), "lib/allies-siklus.ts", "lib/hari-kerja.ts", "lib/risiko-who.ts", "lib/batas-ukur.ts", "lib/lembar-kerja.ts", "lib/padanan-nomenklatur.ts", "lib/kir.ts", "lib/kalibrasi.ts", "lib/klasifikasi-ikatemi.ts"]);
  const luput: string[] = [];
  let ketemu = 0;
  for (const f of berkas) {
    if (f === "lib/daftar-pustaka.ts") continue;
    for (const m of baca(f).matchAll(/\b(Permenkes|Kepmenkes|Permendagri|Permenaker|Permen\w*|Perpres|Pergub|Kepgub|Perda|UU|PP)\s+(?:No(?:mor|\.)?\s*)?(\d+)\s*(?:\/|Tahun\s+|Th\.?\s*)(\d{4})/g)) { ketemu++; if (!daftar.has(m.slice(1, 4).join(" "))) luput.push(`${m[0]} di ${f}`); }
  }
  assert.ok(ketemu > 15, `hanya ${ketemu} sebutan yang terbaca`);
  assert.deepEqual([...new Set(luput)], [], "tambahkan ke src/lib/daftar-pustaka.ts beserta status dan bagian yang memakainya");
});

test("daftar pustaka rapi: id unik, status hanya untuk peraturan, tautan resmi", () => {
  const semua = semuaPustaka(), id = [...DAFTAR_PUSTAKA.map((k) => k.id), ...semua.map((p) => p.id)];
  assert.equal(new Set(id).size, id.length);
  assert.match(DICEK, /^\d{4}-\d{2}-\d{2}$/);
  for (const k of DAFTAR_PUSTAKA) for (const p of k.isi) {
    assert.equal(!!p.status, k.id !== "acuan", p.id);
    if (p.status) assert.ok(p.tautan, `${p.id}: peraturan wajib punya halaman resmi`);
    if (p.status && p.status.label !== "Berlaku") assert.ok(p.status.ket, `${p.id}: sebutkan pengganti atau pengubahnya`);
    if (p.tautan) assert.match(p.tautan, /^https:\/\/(jdih\.kemkes\.go\.id|repository\.kemkes\.go\.id|peraturan\.bpk\.go\.id|setneg\.go\.id|www\.who\.int|doi\.org)\/[^\s?#]+$/, p.id);
  }
});
