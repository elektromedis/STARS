/**
 * Aturan NIP, satu tempat untuk EMAS dan STARS. Aman dipakai di komponen browser.
 * PNS dan PPPK: 18 angka. Pegawai BLUD RSUD: 25 angka. Non-ASN lain memakai nomor yang lebih pendek, jadi batas bawahnya longgar.
 */
export const NIP_ASN = 18, NIP_BLUD = 25, NIP_MIN = 5;
/** Panjang isian di layar: 25 angka ditambah spasi, titik, atau strip. */
export const NIP_KETIK = 40;

export const jenisNip = (pangkat: string | null | undefined): "asn" | "lain" | null => (!pangkat ? null : /BLUD|non-ASN/i.test(pangkat) ? "lain" : "asn");

/** Keterangan di bawah kolom NIP, mengikuti pangkat yang dipilih. */
export const ketNip = (pangkat: string | null | undefined) => {
  const j = jenisNip(pangkat), asn = `PNS dan PPPK: ${NIP_ASN} angka.`, blud = `Pegawai BLUD: ${NIP_BLUD} angka.`;
  return j === "asn" ? asn : j === "lain" ? `${blud} Non-ASN lain boleh lebih pendek.` : `${asn} ${blud}`;
};

/** Pesan galat, atau null bila NIP (sudah tanpa spasi, titik, strip) cocok dengan pangkatnya. */
export function salahNip(nip: string, pangkat: string | null | undefined): string | null {
  if (!/^\d+$/.test(nip)) return "NIP hanya boleh berisi angka.";
  const n = nip.length;
  if (jenisNip(pangkat) === "asn") return n === NIP_ASN ? null : `NIP PNS dan PPPK harus ${NIP_ASN} angka. Yang diisi ${n} angka.`;
  return n > NIP_BLUD ? `NIP paling banyak ${NIP_BLUD} angka. Yang diisi ${n} angka.` : n < NIP_MIN ? `NIP paling sedikit ${NIP_MIN} angka. Yang diisi ${n} angka.` : null;
}

/** NIP untuk tanda tangan: hanya angkanya, paling banyak 25. */
export const angkaNip = (v: unknown) => String(v ?? "").replace(/\D/g, "").slice(0, NIP_BLUD);
