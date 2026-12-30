/** Unduhan pedoman EMAS (PDF dan Word). Isinya diambil dari isi.ts, sama persis dengan halaman /imms/pedoman. */
import { jsPDF } from "jspdf";
import JSZip from "jszip";
import { susunan, type Blok } from "./susunan";
import { TANGGAL, VERSI } from "./isi";

const KAKI = `Pedoman pengguna EMAS, versi ${VERSI}, ${TANGGAL}`;

export function pdfPedoman(masuk: boolean): ArrayBuffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const KIRI = 20, LEBAR = 170, BAWAH = 278;
  let y = 24;
  const muat = (h: number) => { if (y + h > BAWAH) { doc.addPage(); y = 20; } };
  const tulis = (teks: string, o: { besar: number; tebal?: boolean; warna?: [number, number, number]; masukKe?: number; tanda?: string; atas?: number; bawah?: number; sisa?: number }) => {
    const x = KIRI + (o.masukKe ?? 0), tinggi = o.besar * 0.47;
    doc.setFont("helvetica", o.tebal ? "bold" : "normal").setFontSize(o.besar).setTextColor(...(o.warna ?? [30, 34, 40]));
    const baris = doc.splitTextToSize(teks, LEBAR - (o.masukKe ?? 0)) as string[];
    y += o.atas ?? 0;
    muat(tinggi * Math.min(baris.length, 2) + (o.sisa ?? 0)); // judul tidak tertinggal sendirian di kaki halaman
    baris.forEach((b, i) => { if (i) muat(tinggi); if (!i && o.tanda) doc.text(o.tanda, x - 6, y); doc.text(b, x, y); y += tinggi; });
    y += o.bawah ?? 1.4;
  };
  const GAYA: Record<Blok["jenis"], (b: Blok) => void> = {
    sampul: (b) => tulis(b.teks, { besar: 22, tebal: true, warna: [16, 42, 84], bawah: 3 }),
    keterangan: (b) => tulis(b.teks, { besar: 10, warna: [90, 98, 110] }),
    bab: (b) => tulis(b.teks, { besar: 14, tebal: true, warna: [16, 72, 168], atas: 7, bawah: 2, sisa: 32 }),
    sub: (b) => tulis(b.teks, { besar: 10.5, tebal: true, atas: 2, sisa: 8 }),
    teks: (b) => tulis(b.teks, { besar: 10 }),
    nomor: (b) => tulis(b.teks, { besar: 10, masukKe: 7, tanda: `${b.no}.` }),
    poin: (b) => tulis(b.teks, { besar: 10, masukKe: 7, tanda: "-" }),
  };
  for (const b of susunan(masuk)) GAYA[b.jenis](b);
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(120, 126, 136).text(`${KAKI}. Halaman ${i} dari ${n}`, 105, 289, { align: "center" }); }
  return doc.output("arraybuffer");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

export async function docxPedoman(masuk: boolean): Promise<Uint8Array> {
  const teks = (t: string) => `<w:t xml:space="preserve">${esc(t)}</w:t>`;
  const GAYA: Record<Blok["jenis"], string> = { sampul: "Title", keterangan: "Keterangan", bab: "Heading1", sub: "Heading2", teks: "Normal", nomor: "Daftar", poin: "Daftar" };
  const isi = susunan(masuk).map((b) => `<w:p><w:pPr><w:pStyle w:val="${GAYA[b.jenis]}"/></w:pPr><w:r>${b.jenis === "nomor" ? `<w:t>${b.no}.</w:t><w:tab/>` : b.jenis === "poin" ? "<w:t>•</w:t><w:tab/>" : ""}${teks(b.teks)}</w:r></w:p>`).join("");
  const gaya = (id: string, nama: string, p: string, r: string, dasar = true) => `<w:style w:type="paragraph" ${id === "Normal" ? 'w:default="1" ' : ""}w:styleId="${id}"><w:name w:val="${nama}"/>${dasar ? '<w:basedOn w:val="Normal"/>' : ""}<w:qFormat/><w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
  const styles = `${XML}<w:styles ${W}>`
    + gaya("Normal", "Normal", '<w:spacing w:after="80" w:line="264" w:lineRule="auto"/>', '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/>', false)
    + gaya("Title", "Title", '<w:spacing w:after="80"/>', '<w:b/><w:color w:val="102A54"/><w:sz w:val="44"/>')
    + gaya("Heading1", "heading 1", '<w:keepNext/><w:spacing w:before="320" w:after="80"/><w:outlineLvl w:val="0"/>', '<w:b/><w:color w:val="1048A8"/><w:sz w:val="28"/>')
    + gaya("Heading2", "heading 2", '<w:keepNext/><w:spacing w:before="120" w:after="40"/><w:outlineLvl w:val="1"/>', '<w:b/><w:sz w:val="22"/>')
    + gaya("Keterangan", "Keterangan", "<w:keepNext/>", '<w:color w:val="5A626E"/>')
    + gaya("Daftar", "Daftar", '<w:tabs><w:tab w:val="left" w:pos="425"/></w:tabs><w:spacing w:after="40"/><w:ind w:left="425" w:hanging="425"/>', "")
    + "</w:styles>";
  const kaki = `${XML}<w:ftr ${W}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="787E88"/></w:rPr>${teks(`${KAKI}. Halaman `)}</w:r><w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="787E88"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`;
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", CT = "application/vnd.openxmlformats-officedocument.wordprocessingml";
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${CT}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${CT}.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="${CT}.footer+xml"/></Types>`);
  zip.file("_rels/.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/_rels/document.xml.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/footer" Target="footer1.xml"/></Relationships>`);
  zip.file("word/styles.xml", styles);
  zip.file("word/footer1.xml", kaki);
  zip.file("word/document.xml", `${XML}<w:document ${W} xmlns:r="${R}"><w:body>${isi}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: "uint8array" });
}
