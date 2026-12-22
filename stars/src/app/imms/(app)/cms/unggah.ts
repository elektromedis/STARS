import { BATAS_FOTO, BATAS_VIDEO, type MediaCms } from "@/lib/emas-cms";

/**
 * Unggah satu berkas ke /api/imms/cms/media (badan mentah, dengan kemajuan). Dipakai editor CMS di browser.
 * `aset` = untuk logo / kartu Lapor (tidak masuk galeri dashboard).
 */
export function unggahMediaCms(f: File, opsi: { aset?: boolean; kemajuan?: (persen: number) => void } = {}) {
  return new Promise<MediaCms>((ok, gagal) => {
    const video = f.type.startsWith("video/");
    if (f.size > (video ? BATAS_VIDEO : BATAS_FOTO)) return gagal(new Error(video ? "Video maksimal 200 MB." : "Foto maksimal 10 MB."));
    const x = new XMLHttpRequest();
    x.open("POST", "/api/imms/cms/media");
    x.setRequestHeader("x-emas-cms", "1");
    x.setRequestHeader("x-nama-berkas", encodeURIComponent(f.name));
    if (opsi.aset) x.setRequestHeader("x-untuk", "aset");
    x.setRequestHeader("Content-Type", f.type || "application/octet-stream");
    x.upload.onprogress = (e) => { if (e.lengthComputable) opsi.kemajuan?.(Math.round((e.loaded / e.total) * 100)); };
    x.onload = () => { try { const r = JSON.parse(x.responseText); if (x.status === 200 && r.item) ok(r.item); else gagal(new Error(r.error || `Gagal (${x.status})`)); } catch { gagal(new Error(`Gagal (${x.status})`)); } };
    x.onerror = () => gagal(new Error("Koneksi terputus."));
    x.send(f);
  });
}
