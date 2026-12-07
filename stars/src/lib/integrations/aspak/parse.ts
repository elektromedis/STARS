/** Pengurai HTML ASPAK (aspak.kemkes.go.id/aplikasi). Murni — mudah diuji dengan HTML tiruan. */

export type BarisAspak = {
  jenisId: string | null; kelompok: string; pelayanan: string; ruangan: string; nama: string;
  nomorSeri: string; tipe: string; merek: string; distributor: string; tahun: number | null;
  sumberDana: string; kondisi: string; valid: boolean; harga: number | null; keterangan: string;
};

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export const dekode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m);
const teks = (h: string) => dekode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const bagian = (h: string) => h.split(/<br\s*\/?>/i).map(teks);

/** Halaman login ASPAK (form LoginForm[password]) — artinya sesi belum/tidak lagi masuk. */
export const halamanLoginAspak = (html: string) => /name=['"]LoginForm\[password\]['"]/.test(html);
/** Pesan galat login ASPAK. */
export const loginDitolak = (html: string) => /Incorrect username or password/i.test(html);
/** Id RS ASPAK dari URL tujuan /mapdata/<id> atau /masterrs/<id>. */
export const idRsDariUrl = (url: string) => /\/(?:mapdata|masterrs)\/(\d+)(?:[/?#]|$)/.exec(url)?.[1] ?? null;

/** Rincian Alat Kesehatan (GET /mapdata/xload/<idRs>?tag=rincian). */
export function bacaRincian(html: string): BarisAspak[] {
  const out: BarisAspak[] = [];
  let kelompok = "", pelayanan = "", ruangan = "";
  for (const m of html.matchAll(/<tr([^>]*)>([\s\S]*?)<\/tr>/gi)) {
    const attr = m[1], sel = [...m[2].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/gi)];
    const isi = sel.filter((c) => !/class=["']spanner["']/.test(c[1])).map((c) => c[2]);
    if (/first-row/.test(attr)) { kelompok = teks(isi.at(-1) ?? ""); pelayanan = ruangan = ""; continue; }
    if (/second-row/.test(attr)) { pelayanan = teks(isi.at(-1) ?? ""); ruangan = ""; continue; }
    if (/third-row/.test(attr)) { ruangan = teks(isi.at(-1) ?? ""); continue; }
    if (!/data-row/.test(attr) || isi.length < 8) continue;
    const [sn, tp = ""] = bagian(isi[1]);
    const [mk, dist = ""] = bagian(isi[2]);
    const ket = teks(isi[7]);
    const rp = /Rp\.?\s*([\d.,]+)/.exec(ket)?.[1];
    const th = Number(teks(isi[3]));
    out.push({
      jenisId: /data-id=["']([^"']*)["']/.exec(attr)?.[1] || null,
      kelompok, pelayanan, ruangan, nama: teks(isi[0]),
      nomorSeri: sn.replace(/^S\s*\/\s*N\s*:\s*/i, "").trim(),
      tipe: tp.replace(/^Type\s*:\s*/i, "").trim(),
      merek: mk.replace(/\s*\(M\)\s*$/, "").trim(), distributor: dist,
      tahun: Number.isInteger(th) && th > 1900 && th < 2200 ? th : null,
      sumberDana: teks(isi[4]), kondisi: teks(isi[5]), valid: /✔|✓/.test(teks(isi[6])),
      harga: rp ? Number(rp.replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".")) || null : null,
      keterangan: ket,
    });
  }
  return out;
}

/** Kunci stabil per baris (dipakai untuk mempertahankan keputusan manual antar baca ulang). Baris identik diberi #urutan. */
export function beriKunci<T extends BarisAspak>(baris: T[]): (T & { kunci: string })[] {
  const n = new Map<string, number>();
  return baris.map((b) => {
    const k = [b.jenisId ?? "", b.ruangan, b.nomorSeri, b.tipe, b.merek, b.tahun ?? ""].join("|").toUpperCase().slice(0, 400);
    const i = (n.get(k) ?? 0) + 1; n.set(k, i);
    return { ...b, kunci: `${k}#${i}` };
  });
}

// ── Tahap 2 (isi ASPAK): halaman Input Data › Alat ──

export type RuangAspak = { idKategori: number; nama: string; pelayanan: string; kelompok: string; aktif: boolean };

/** Pohon ruang ASPAK (GET /nualatrs/index?if=<idRs>): kelompok (h5) › pelayanan (a.j-tree-node-active) › ruang (li.is-sub). Ruang "disabled" = belum diaktifkan di ASPAK. */
export function bacaPohonRuang(html: string): RuangAspak[] {
  const out: RuangAspak[] = [];
  let kelompok = "", pelayanan = "";
  const pola = /<h5[^>]*title=["']([^"']*)["']|<a[^>]*class=["']j-tree-node-active["'][^>]*>([\s\S]*?)<\/a>|<li class=["']([^"']*is-sub[^"']*)["'][^>]*>\s*<a\s+href=["'][^"']*\/nualatrs\/index\/(\d+)\?if=\d+["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(pola)) {
    if (m[1] != null) { kelompok = teks(m[1]); continue; }
    if (m[2] != null) { pelayanan = teks(m[2]); continue; }
    out.push({ idKategori: Number(m[4]), nama: teks(m[5]), pelayanan, kelompok, aktif: !/\bdisabled\b/.test(m[3]) });
  }
  return out;
}

/** Unit ruang (idroom) dalam satu kategori ruang (GET /nualatrs/index/<idKategori>?if=<idRs>). Biasanya satu. */
export function bacaUnitRuang(html: string, idKategori: number): { idRuangan: number; label: string }[] {
  const pills = /<ul class=["']nav nav-pills["']>([\s\S]*?)<\/ul>/i.exec(html)?.[1] ?? "";
  const out = new Map<number, string>();
  for (const m of pills.matchAll(new RegExp(`href=["'][^"']*/nualatrs/index/${idKategori}\\?[^"']*idroom=(\\d+)["'](?:[^>]*?title=["']([^"']*)["'])?[^>]*>([\\s\\S]*?)</a>`, "gi")))
    out.set(Number(m[1]), [teks(m[3]), m[2] ? `(${dekode(m[2])})` : ""].filter(Boolean).join(" "));
  if (!out.size) for (const m of html.matchAll(/class=["']j-add-lainya["'][^>]*?data-idroom=["'](\d+)["']/gi)) out.set(Number(m[1]), "");
  return [...out].map(([idRuangan, label]) => ({ idRuangan, label }));
}

/** Daftar unit satu jenis alat di satu ruang (GET /nualatrs/authoring/<idKategori>?ida=..&ju=1&if=..&idroom=..): nomor seri yang sudah ada + kode KFA baris tambah. */
export function bacaAuthoring(html: string): { nomorSeri: string[]; kfa: string | null } {
  const nomorSeri = [...html.matchAll(/data-field=["']no_seri["']\s+data-value=["']([^"']*)["']/gi)].map((m) => dekode(m[1]).trim());
  const kfa = /class=["']j-add-row["'][^>]*?data-kfa-code=["']([^"']*)["']/i.exec(html)?.[1]?.trim() || null;
  return { nomorSeri, kfa };
}
