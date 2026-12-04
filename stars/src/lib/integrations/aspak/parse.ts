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
