/**
 * Primitif isometrik + eksterior gedung RSUD Cipayung untuk adegan /perjalanan.
 * Mengacu foto udara: menara putih 5 lantai dengan lis & pilar biru, papan "RSUD Cipayung" berlogo palang,
 * atap berisi ruang mesin, atap seng & unit AC, kanopi IGD biru, gedung samping beratap merah,
 * parkir depan dengan mobil & ambulans, dan pepohonan rimbun. Semua digambar sendiri (SVG primitif).
 */
import type { ReactNode } from "react";

export const S = 30; // satuan grid → px
const O = { x: 640, y: 150 };
export const P = (x: number, y: number, z = 0): [number, number] => [O.x + (x - y) * S * 0.866, O.y + (x + y) * S * 0.5 - z * S];
export const pts = (a: [number, number][]) => a.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");

/** Balok isometrik: tiga sisi tampak (atas, depan-kiri +y, depan-kanan +x). */
export function Balok({ x, y, z = 0, w, d, h, c = "perabot" }: { x: number; y: number; z?: number; w: number; d: number; h: number; c?: string }) {
  return (
    <g className={`pj-${c}`}>
      <polygon className="pj-kiri" points={pts([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)])} />
      <polygon className="pj-kanan" points={pts([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)])} />
      <polygon className="pj-atas" points={pts([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)])} />
    </g>
  );
}

/** Orang sederhana (badan + kepala) berdiri di titik grid. */
export function Orang({ x, y, baju = "teal" }: { x: number; y: number; baju?: "teal" | "navy" | "putih" | "amber" }) {
  const [sx, sy] = P(x, y);
  return (
    <g className={`pj-orang pj-baju-${baju}`}>
      <ellipse cx={sx} cy={sy} rx={8} ry={4} className="pj-bayang" />
      <rect x={sx - 6} y={sy - 30} width={12} height={28} rx={6} className="pj-badan" />
      <circle cx={sx} cy={sy - 37} r={6} className="pj-kepala" />
    </g>
  );
}

/** Persegi pada bidang dinding: "y" = sisi depan-kiri (y tetap, membentang x), "x" = sisi depan-kanan (x tetap, membentang y). */
const panel = (sisi: "x" | "y", tetap: number, a: number, b: number, z1: number, z2: number) =>
  sisi === "y" ? pts([P(a, tetap, z1), P(b, tetap, z1), P(b, tetap, z2), P(a, tetap, z2)]) : pts([P(tetap, a, z1), P(tetap, b, z1), P(tetap, b, z2), P(tetap, a, z2)]);

/** Matriks agar teks "menempel" di dinding. */
const tempel = (sisi: "x" | "y", [ox, oy]: [number, number]) => (sisi === "y" ? `matrix(0.866 0.5 0 1 ${ox} ${oy})` : `matrix(0.866 -0.5 0 1 ${ox} ${oy})`);

function Pohon({ x, y, r = 1 }: { x: number; y: number; r?: number }) {
  const [sx, sy] = P(x, y);
  return (
    <g className="pj-pohon">
      <ellipse cx={sx} cy={sy} rx={22 * r} ry={11 * r} className="pj-bayang" />
      <rect x={sx - 3} y={sy - 26 * r} width={6} height={26 * r} className="pj-batang" />
      <circle cx={sx} cy={sy - 40 * r} r={24 * r} className="pj-daun" />
      <circle cx={sx - 11 * r} cy={sy - 50 * r} r={14 * r} className="pj-daun-terang" />
      <circle cx={sx + 10 * r} cy={sy - 34 * r} r={13 * r} className="pj-daun-gelap" />
    </g>
  );
}

function Mobil({ x, y, warna, ambulans }: { x: number; y: number; warna: string; ambulans?: boolean }) {
  // mobil menghadap sumbu x (panjang 1,7 × lebar 0,85)
  return (
    <g>
      <Balok x={x} y={y} w={1.7} d={0.85} h={0.42} c={`mobil-${warna}`} />
      <Balok x={x + (ambulans ? 0.15 : 0.35)} y={y + 0.08} z={0.42} w={ambulans ? 1.15 : 0.95} d={0.69} h={ambulans ? 0.5 : 0.3} c={ambulans ? "mobil-putih" : "kaca-mobil"} />
      {ambulans && <polygon className="pj-merah" points={panel("y", y + 0.85, x + 0.1, x + 1.6, 0.25, 0.36)} />}
      {ambulans && <Balok x={x + 0.55} y={y + 0.3} z={0.92} w={0.3} d={0.25} h={0.1} c="sirene" />}
    </g>
  );
}

/** Bagian luar di belakang/samping gedung: tanah, rumput, jalan, parkir, gedung samping, pohon belakang. */
export function LuarBelakang() {
  return (
    <g aria-hidden>
      <polygon className="pj-tanah" points={pts([P(-14, -7), P(24, -7), P(24, 31), P(-14, 31)])} />
      <polygon className="pj-rumput" points={pts([P(-14, -7), P(24, -7), P(24, -2), P(-14, -2)])} />
      <polygon className="pj-rumput" points={pts([P(16.5, -2), P(24, -2), P(24, 31), P(16.5, 31)])} />
      <polygon className="pj-tanah-merah" points={pts([P(-14, 4.5), P(-9.5, 4.5), P(-9.5, 20), P(-14, 20)])} />
      <polygon className="pj-jalan" points={pts([P(-14, 1.6), P(-0.6, 1.6), P(-0.6, 3.4), P(-14, 3.4)])} />
      <polygon className="pj-jalan" points={pts([P(15.6, -7), P(17.4, -7), P(17.4, 31), P(15.6, 31)])} />
      <polygon className="pj-aspal" points={pts([P(-9, 21), P(15, 21), P(15, 29), P(-9, 29)])} />
      {Array.from({ length: 8 }, (_, n) => <polygon key={n} className="pj-garis-parkir" points={pts([P(-6 + n * 2.2, 25.6), P(-5.9 + n * 2.2, 25.6), P(-5.9 + n * 2.2, 28.6), P(-6 + n * 2.2, 28.6)])} />)}
      {/* pohon belakang & kiri */}
      {[[-3, -4, 1.2], [2, -5, 1], [7, -5.5, 1.3], [12, -4.5, 1.1], [18.5, -3, 1.2], [19, 3, 1], [-11, -2, 1.1], [-12.5, 6, 0.9]].map(([x, y, r], k) => <Pohon key={k} x={x} y={y} r={r} />)}
      {/* gedung samping 2 lantai beratap merah + selasar abu */}
      <Balok x={-8.8} y={11} w={7} d={8} h={2.8} c="putih" />
      {Array.from({ length: 4 }, (_, n) => <polygon key={n} className="pj-kaca" points={panel("y", 19, -8.2 + n * 1.7, -7.2 + n * 1.7, 1.6, 2.3)} />)}
      {Array.from({ length: 4 }, (_, n) => <polygon key={`b${n}`} className="pj-kaca" points={panel("x", -1.8, 11.6 + n * 1.8, 12.6 + n * 1.8, 1.6, 2.3)} />)}
      <polygon className="pj-genteng-kiri" points={pts([P(-9.1, 19.3, 2.8), P(-1.5, 19.3, 2.8), P(-1.5, 15, 3.9), P(-9.1, 15, 3.9)])} />
      <polygon className="pj-genteng-atas" points={pts([P(-9.1, 10.7, 2.8), P(-1.5, 10.7, 2.8), P(-1.5, 15, 3.9), P(-9.1, 15, 3.9)])} />
      <polygon className="pj-genteng-sisi" points={pts([P(-1.5, 10.7, 2.8), P(-1.5, 19.3, 2.8), P(-1.5, 15, 3.9)])} />
      <Balok x={-8.4} y={19} w={5} d={1.6} h={0.12} z={1.3} c="abu" />
      {[-8.2, -6, -3.6].map((x) => <Balok key={x} x={x} y={20.4} w={0.12} d={0.12} h={1.3} c="putih" />)}
      <Balok x={-11.5} y={12} w={1.5} d={1.5} h={1.2} c="tangki" />
    </g>
  );
}

/** Menara utama 5 lantai — menutupi ruang-ruang; memudar & terangkat saat mulai digulir. */
export function Menara() {
  const L = 1.5, H = 5 * L; // tinggi lantai, tinggi gedung
  const x0 = -0.6, x1 = 14.6, y0 = -0.6, y1 = 19.6;
  const jendelaY: ReactNode[] = [], jendelaX: ReactNode[] = [];
  for (let f = 1; f < 5; f++) {
    const z1 = f * L + 0.45, z2 = f * L + 1.05;
    for (let x = 0.2; x < 13.8; x += 1.35) {
      if (f >= 4 && x > 4.4) continue; // tempat papan nama
      jendelaY.push(<polygon key={`${f}-${x}`} className="pj-kaca" points={panel("y", y1, x, x + 0.7, z1, z2)} />);
    }
    for (let y = 0.2; y < 18.8; y += 1.35) {
      if (y > 11.4 && y < 13.4) continue; // pilar biru
      jendelaX.push(<polygon key={`${f}-${y}`} className="pj-kaca" points={panel("x", x1, y, y + 0.55, z1, z2)} />);
    }
  }
  const [tx, ty] = P(9.7, y1 + 0.05, H - 1.25);
  const [ix, iy] = P(7.3, y1 + 1.6, 1.7);
  return (
    <g aria-hidden>
      {/* dinding */}
      <polygon className="pj-dinding-kiri-rs" points={panel("y", y1, x0, x1, 0, H)} />
      <polygon className="pj-dinding-kanan-rs" points={panel("x", x1, y0, y1, 0, H)} />
      <polygon className="pj-atap" points={pts([P(x0, y0, H), P(x1, y0, H), P(x1, y1, H), P(x0, y1, H)])} />
      {jendelaY}{jendelaX}
      {/* lantai dasar: pintu kaca & etalase */}
      <polygon className="pj-kaca-terang" points={panel("y", y1, 1, 6, 0.1, 1.1)} />
      <polygon className="pj-kaca-terang" points={panel("x", x1, 2, 10.5, 0.1, 1.1)} />
      <polygon className="pj-kaca-terang" points={panel("x", x1, 14, 18.8, 0.1, 1.1)} />
      {/* lis biru atas (parapet) & lis lantai 1 */}
      <Balok x={x0 - 0.1} y={y1 - 0.25} z={H - 0.55} w={x1 - x0 + 0.2} d={0.4} h={0.6} c="biru" />
      <Balok x={x1 - 0.25} y={y0 - 0.1} z={H - 0.55} w={0.4} d={y1 - y0 + 0.2} h={0.6} c="biru" />
      <Balok x={x0 - 0.1} y={y1 - 0.2} z={L - 0.12} w={x1 - x0 + 0.2} d={0.3} h={0.18} c="biru" />
      <Balok x={x1 - 0.2} y={y0 - 0.1} z={L - 0.12} w={0.3} d={y1 - y0 + 0.2} h={0.18} c="biru" />
      {/* pilar biru vertikal di sisi kanan */}
      <Balok x={x1 - 0.1} y={11.6} w={0.45} d={0.35} h={H + 0.2} c="biru" />
      <Balok x={x1 - 0.1} y={13.1} w={0.45} d={0.35} h={H + 0.2} c="biru" />
      {/* papan nama berbingkai biru dengan logo palang */}
      <polygon className="pj-papan-rs" points={panel("y", y1 + 0.03, 5.1, 14.3, H - 2.15, H - 0.75)} />
      <g transform={tempel("y", P(5.5, y1 + 0.05, H - 1.15))}>
        <text className="pj-tulisan-kecil" x={0} y={0}>Rumah Sehat</text>
        <text className="pj-tulisan-kecil" x={0} y={15}>untuk Jakarta</text>
      </g>
      <g transform={tempel("y", P(8.95, y1 + 0.05, H - 1.45))}>
        <rect x={-6} y={-20} width={12} height={36} className="pj-palang" />
        <rect x={-18} y={-8} width={36} height={12} className="pj-palang" />
      </g>
      <g transform={tempel("y", [tx, ty])}><text className="pj-tulisan-rs" x={0} y={0}>RSUD Cipayung</text></g>
      {/* kanopi IGD + huruf merah */}
      <Balok x={4.2} y={y1} z={1.35} w={7.2} d={2.4} h={0.22} c="biru" />
      <Balok x={4.25} y={y1 + 0.05} z={1.57} w={7.1} d={2.3} h={0.08} c="seng" />
      {[4.4, 7.7, 11].map((x) => <Balok key={x} x={x} y={y1 + 2.1} w={0.14} d={0.14} h={1.35} c="putih" />)}
      <g transform={tempel("y", [ix, iy])}><text className="pj-igd" x={0} y={0}>IGD</text></g>
      <Balok x={x1} y={14.5} z={1.25} w={1.6} d={4.6} h={0.2} c="biru" />
      {/* atap: ruang mesin, atap seng, unit AC, tandon */}
      <Balok x={0.6} y={0.6} z={H} w={6} d={7.5} h={1.6} c="putih" />
      <Balok x={0.4} y={0.4} z={H + 1.6} w={6.4} d={7.9} h={0.15} c="seng" />
      <Balok x={0.6} y={8.05} z={H + 1.35} w={6} d={0.1} h={0.25} c="biru" />
      {[1.3, 2.9, 4.5].map((x) => <polygon key={x} className="pj-kaca" points={panel("y", 8.1, x, x + 0.8, H + 0.6, H + 1.2)} />)}
      <Balok x={7.4} y={1.4} z={H} w={5.8} d={8.2} h={0.6} c="seng" />
      <Balok x={9.2} y={11.2} z={H} w={4.2} d={6.2} h={0.9} c="putih" />
      <Balok x={9} y={11} z={H + 0.9} w={4.6} d={6.6} h={0.3} c="seng" />
      {Array.from({ length: 6 }, (_, n) => <Balok key={n} x={1 + n * 1.1} y={17.6} z={H} w={0.8} d={0.6} h={0.5} c="ac" />)}
      {Array.from({ length: 3 }, (_, n) => <Balok key={`v${n}`} x={1.2} y={10 + n * 1.6} z={H} w={0.9} d={0.9} h={0.4} c="ac" />)}
      <Balok x={3.2} y={11.5} z={H} w={1.4} d={1.4} h={1.1} c="tangki" />
      {/* unit AC menempel di dinding kiri */}
      {Array.from({ length: 5 }, (_, n) => <Balok key={`d${n}`} x={0.4 + n * 0.95} y={y1} z={H - 2.75} w={0.7} d={0.3} h={0.45} c="ac" />)}
    </g>
  );
}

/** Bagian luar di depan gedung (digambar paling akhir): mobil parkir, ambulans bergerak, pohon depan, orang. */
export function LuarDepan() {
  const mobil: [number, number, string][] = [[-5.6, 26.2, "putih"], [-3.4, 26.2, "merah"], [-1.2, 26.2, "putih"], [1, 26.2, "kuning"], [3.2, 26.2, "hitam"], [5.4, 26.2, "putih"], [9.6, 26.2, "hitam"], [-5.6, 22.2, "kuning"]];
  const [ax, ay] = P(-14, 2.1), [bx, by] = P(-1.4, 2.1);
  return (
    <g aria-hidden>
      {mobil.map(([x, y, w], k) => <Mobil key={k} x={x} y={y} warna={w} />)}
      <Mobil x={-7.8} y={21.6} warna="putih" ambulans />
      <g className="pj-ambulans-jalan" style={{ ["--dx" as string]: `${bx - ax}px`, ["--dy" as string]: `${by - ay}px` }}>
        <Mobil x={-14} y={2.1} warna="putih" ambulans />
      </g>
      {[[17, 12, 1.4], [18.5, 18, 1.3], [17.6, 24, 1.5], [13.5, 23, 1.1], [-10.5, 24, 1.2], [-11.5, 29, 1], [2, 30, 1.3], [9, 30.5, 1.2], [16, 29, 1.2]].map(([x, y, r], k) => <Pohon key={k} x={x} y={y} r={r} />)}
      <Orang x={6.4} y={22.4} baju="putih" /><Orang x={9.6} y={23} baju="navy" /><Orang x={-2.4} y={22.8} baju="amber" />
    </g>
  );
}
