/**
 * Pengurai halaman TRILUX CMMS PLUS (Yii, HTML). Murni (tanpa I/O) agar mudah diuji.
 *  - Daftar inventaris  /inventarisr/list?t=0&InventoryModel_page=N → id aset + total.
 *  - Info aset          /info/asset/<id>        → nama, SN, merk, tipe; "Lokasi" = RUANGAN, "Pelayanan" baris 1 = UNIT KERJA.
 *  - Info pemeliharaan  /info/pemeliharaan/<id> → panel "Data Kalibrasi": tanggal, hasil (LAIK/TIDAK LAIK), Exp.
 */
import * as cheerio from "cheerio";

const rapi = (s: string | undefined | null) => { const t = (s ?? "").replace(/\s+/g, " ").trim(); return t && t !== "-" ? t : null; };

const BULAN: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, agu: 7, agt: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11 };

/** "17-Oct-2026" / "17-Okt-2026" / "2026-10-17" → Date (UTC tengah malam). Tidak dikenal → null. */
export function tanggalTp(v: string | null | undefined): Date | null {
  const t = (v ?? "").trim();
  let m = t.match(/^(\d{1,2})[-\s/]([A-Za-z]{3})[A-Za-z]*[-\s/](\d{4})$/);
  if (m) { const b = BULAN[m[2].toLowerCase()]; if (b == null) return null; const d = new Date(Date.UTC(+m[3], b, +m[1])); return d.getUTCDate() === +m[1] ? d : null; }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) { const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCDate() === +m[3] ? d : null; }
  return null;
}

/** Halaman daftar: id aset unik (urut tampil) + total hasil ("Menampilkan 1-20 dari 317 hasil"). */
export function bacaDaftar(html: string): { ids: number[]; total: number | null } {
  const ids: number[] = [];
  for (const m of html.matchAll(/href=["']\/info\/asset\/(\d+)["']/g)) { const n = Number(m[1]); if (!ids.includes(n)) ids.push(n); }
  const t = html.match(/dari\s+([\d.,]+)\s+hasil/i);
  return { ids, total: t ? Number(t[1].replace(/[.,]/g, "")) : null };
}

/** Istilah RSUD Cipayung: "Lokasi" = RUANGAN, "Pelayanan" = UNIT KERJA. `lokasi` menyimpan teks Pelayanan lengkap (semua baris). */
export type AsetTp = { nama: string; nomorSeri: string | null; merek: string | null; tipe: string | null; ruangan: string | null; unitKerja: string | null; lokasi: string | null };

/** Halaman info aset: tabel label → nilai (SN, Merk, Tipe, Lokasi, Pelayanan[2 baris]). */
export function bacaAset(html: string): AsetTp | null {
  const $ = cheerio.load(html);
  // Tabel aset = tabel yang punya baris berlabel "SN" (sidebar juga memakai .media-body, jadi jangan ambil yang pertama).
  const tabel = $("table").filter((_, t) => $(t).find("tr > td:first-child").toArray().some((td) => rapi($(td).text())?.toUpperCase() === "SN")).first();
  if (!tabel.length) return null;
  const media = tabel.closest(".media-body");
  const panel = tabel.closest(".panel");
  const nama = rapi(media.find("h4").first().text()) ?? rapi(panel.find(".panel-title").first().text())?.replace(/\s+-\s+[^-]*$/, "") ?? null;
  const nilai: Record<string, string[]> = {};
  let terakhir = "";
  tabel.find("tr").each((_, tr) => {
    const td = $(tr).find("td");
    if (!td.length) return;
    const pertama = $(td[0]);
    if (td.length >= 2 && (pertama.attr("colspan") == null)) {
      terakhir = rapi(pertama.text())?.toLowerCase() ?? "";
      nilai[terakhir] = [rapi($(td[1]).text()) ?? ""];
    } else if (terakhir) nilai[terakhir]?.push(rapi(pertama.text()) ?? "");
  });
  if (!nama) return null;
  const v = (k: string) => (nilai[k]?.[0] || null);
  const pel = (nilai["pelayanan"] ?? []).filter(Boolean);
  return { nama, nomorSeri: v("sn"), merek: v("merk"), tipe: v("tipe"), ruangan: v("lokasi"), unitKerja: pel[0] ?? null, lokasi: pel.length ? pel.join(" / ") : null };
}

export type KalTp = { tanggal: string; hasil: string | null; laik: boolean | null; berlaku: string | null };

/** Panel "Data Kalibrasi" di halaman info pemeliharaan. Baris "-Tidak ada data kalibrasi-" diabaikan. */
export function bacaKalibrasi(html: string): KalTp[] {
  const $ = cheerio.load(html);
  const panel = $(".panel").filter((_, p) => /data kalibrasi/i.test($(p).find(".panel-heading").first().text())).first();
  const out: KalTp[] = [];
  panel.find("tbody tr").each((_, tr) => {
    const sel = $(tr).find("td").map((__, td) => rapi($(td).text()) ?? "").get();
    if (sel.length < 2) return;
    const tgl = tanggalTp(sel[1]);
    if (!tgl) return;
    const hasil = sel[2] || null;
    const exp = tanggalTp((sel[3] ?? "").replace(/^exp\s*:\s*/i, ""));
    const laik = hasil ? (/tidak\s*laik|not|gagal|fail/i.test(hasil) ? false : /laik|lulus|pass|baik/i.test(hasil) ? true : null) : null;
    out.push({ tanggal: tgl.toISOString().slice(0, 10), hasil, laik, berlaku: exp ? exp.toISOString().slice(0, 10) : null });
  });
  return out;
}

/** true bila HTML adalah halaman login (sesi habis). */
export const halamanLoginTp = (html: string) => /id=["']gs_login_form["']|name=["']LoginForm\[password\]["']/.test(html);

/** Pustaka Digital (/storage/default/index): folder level 3 (nama = nomor seri) beserta nama folder induk level 2 (nama alat). */
export type FolderTp = { id: number; nama: string; induk: string | null };
export function bacaPohonFolder(html: string): FolderTp[] {
  const out: FolderTp[] = [];
  let induk: string | null = null;
  const re = /<a\b[^>]*\bdata-id=["'](\d+)["'][^>]*\bdata-level=["'](\d+)["'][^>]*\bclass=["'][^"']*\bj-tree-folder\b[^"']*["'][^>]*>([\s\S]*?)<\/a>/g;
  for (const m of html.matchAll(re)) {
    const nama = rapi(cheerio.load(m[3]).text());
    if (m[2] === "2") induk = nama;
    else if (m[2] === "3" && nama) out.push({ id: Number(m[1]), nama, induk });
  }
  return out;
}

/** Isi folder (/storage/folder/view/if/<n>?id=&p=&t=, JSON {success, data:{html,total}}): berkas + total. */
export type BerkasTp = { id: number; url: string; judul: string; diunggah: string | null };
export function bacaIsiFolder(teks: string): { berkas: BerkasTp[]; total: number } {
  let j: { success?: boolean; data?: { html?: string; total?: number | string } };
  try { j = JSON.parse(teks); } catch { throw new Error("isi folder Pustaka Digital bukan JSON"); }
  if (!j.success) throw new Error("isi folder Pustaka Digital: success=false");
  const $ = cheerio.load(j.data?.html ?? "");
  const berkas: BerkasTp[] = [];
  $("a.j-item-file").each((_, el) => {
    const a = $(el), id = Number(a.attr("data-id")), url = (a.attr("data-url") ?? "").trim();
    if (!id || !url) return;
    const tgl = $(el).find("li.volatile").first().text().trim().match(/^(\d{4}-\d{2}-\d{2})/);
    berkas.push({ id, url, judul: rapi(a.attr("data-title")) ?? `berkas-${id}`, diunggah: tgl ? tgl[1] : null });
  });
  return { berkas, total: Number(j.data?.total ?? berkas.length) || 0 };
}

/** Nomor pustaka di alamat isi folder ("Url_loadcontent='/storage/folder/view/if/2093200328'"). */
export function bacaIdPustaka(html: string): string | null {
  return html.match(/\/storage\/folder\/view\/if\/(\d+)/)?.[1] ?? null;
}
