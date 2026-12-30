/**
 * Atom logo EMAS untuk kanvas, dipakai LogoEmasHidup dan ALLIES saat ia menempel di logo, jadi ukuran, orbit, dan tebal garisnya pasti sama.
 * Model 3D: tiga orbit (lingkaran) dimiringkan di ruang, seluruh atom berputar pelan pada sumbu tegak, lalu diproyeksikan dengan perspektif.
 * Bagian orbit/elektron di belakang inti digambar lebih dulu dan lebih redup. Satuan: logo = 100 x 100, pusatnya di (0, 0).
 */
const ORBIT = [{ az: 0, cepat: 0.9 }, { az: Math.PI / 3, cepat: 1.15 }, { az: (2 * Math.PI) / 3, cepat: 0.75 }];
const MIRING = 1.2, R = 40, F = 220, N = 56;
/** Jari-jari inti, dan tebal garis tepinya. */
export const INTI = 15, TEPI_INTI = 2.6;
type T = { x: number; y: number; z: number };
type Ctx = CanvasRenderingContext2D;
const putar = (p: T, yaw: number, pitch: number): T => {
  const x1 = p.x * Math.cos(yaw) + p.z * Math.sin(yaw), z1 = -p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
  const y2 = p.y * Math.cos(pitch) - z1 * Math.sin(pitch), z2 = p.y * Math.sin(pitch) + z1 * Math.cos(pitch);
  return { x: x1, y: y2, z: z2 };
};
const titikOrbit = (az: number, th: number): T => {
  // lingkaran di bidang XY, dimiringkan pada sumbu X, lalu diputar az pada sumbu Z
  const x0 = R * Math.cos(th), y0 = R * Math.sin(th) * Math.cos(MIRING), z0 = R * Math.sin(th) * Math.sin(MIRING);
  return { x: x0 * Math.cos(az) - y0 * Math.sin(az), y: x0 * Math.sin(az) + y0 * Math.cos(az), z: z0 };
};

/** Inti asli: bola bercahaya dengan palang medis. kuat 0 sampai 1 = kepekatannya saat berganti dengan ALLIES; besarPalang menyamakan palangnya bila kanvas pemakai lebih tajam. */
export function intiPalang(c: Ctx, k: number, t: number, kuat = 1, besarPalang = 1) {
  const r = INTI * k * (1 + Math.sin(t * 2.1) * 0.05);
  c.globalAlpha = 0.35 * kuat; c.beginPath(); c.arc(0, 0, r * 1.6, 0, Math.PI * 2);
  const halo = c.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.6); halo.addColorStop(0, "rgba(45,212,191,.7)"); halo.addColorStop(1, "rgba(45,212,191,0)");
  c.fillStyle = halo; c.fill();
  c.globalAlpha = kuat;
  const inti = c.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r);
  inti.addColorStop(0, "#99f6e4"); inti.addColorStop(0.55, "#14b8a6"); inti.addColorStop(1, "#0e7490");
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = inti; c.fill();
  c.lineWidth = TEPI_INTI * k; c.strokeStyle = "#3b82f6"; c.stroke();
  const p = (r / 15) * besarPalang; c.fillStyle = "#fff";
  c.fillRect(-4 * k * p, -10 * k * p, 8 * k * p, 20 * k * p); c.fillRect(-10 * k * p, -4 * k * p, 20 * k * p, 8 * k * p);
}

/** k = piksel per satuan, t = detik. inti = pengganti inti palang. terbuka 0 sampai 1 = setengah orbit depan ikut ke belakang inti. */
export function lukisAtom(c: Ctx, k: number, t: number, gelap: boolean, inti: (c: Ctx, k: number, t: number) => void = (...a) => intiPalang(...a), terbuka = 0) {
  const yaw = t * 0.55, pitch = 0.32 + Math.sin(t * 0.4) * 0.12;
  const proyek = (p: T) => { const q = putar(p, yaw, pitch), s = F / (F + q.z); return { x: q.x * s * k, y: q.y * s * k, z: q.z, s }; };
  const garis = c.createLinearGradient(-46 * k, -46 * k, 46 * k, 46 * k);
  garis.addColorStop(0, "#22d3ee"); garis.addColorStop(0.5, "#3b82f6"); garis.addColorStop(1, "#8b5cf6");
  const elektron = ORBIT.map((o, i) => proyek(titikOrbit(o.az, t * o.cepat * 2 + i * 2.1)));
  const gambarOrbit = (depan: boolean, kuat = 1) => ORBIT.forEach((o) => {
    let prev = proyek(titikOrbit(o.az, 0));
    for (let j = 1; j <= N; j++) {
      const cur = proyek(titikOrbit(o.az, (j / N) * Math.PI * 2));
      const zTengah = (prev.z + cur.z) / 2;
      if ((zTengah < 0) === depan) {
        c.beginPath(); c.moveTo(prev.x, prev.y); c.lineTo(cur.x, cur.y);
        c.strokeStyle = garis; c.lineCap = "round";
        c.lineWidth = (depan ? 3.8 : 2.6) * k * ((prev.s + cur.s) / 2);
        c.globalAlpha = (depan ? 0.95 : 0.4) * kuat; c.stroke();
      }
      prev = cur;
    }
  });
  const gambarElektron = (depan: boolean, kuat = 1) => elektron.forEach((e) => {
    if ((e.z < 0) !== depan) return;
    c.globalAlpha = (depan ? 1 : 0.55) * kuat;
    const r = 6 * k * e.s;
    const g = c.createRadialGradient(e.x - r * 0.3, e.y - r * 0.3, r * 0.1, e.x, e.y, r);
    g.addColorStop(0, "#a7f3d0"); g.addColorStop(1, "#14b8a6");
    c.beginPath(); c.arc(e.x, e.y, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.lineWidth = 1.4 * k; c.strokeStyle = gelap ? "#0b0d14" : "#ffffff"; c.stroke();
  });
  gambarOrbit(false); gambarElektron(false);
  if (terbuka > 0) { gambarOrbit(true, terbuka); gambarElektron(true, terbuka); }
  c.globalAlpha = 1; inti(c, k, t);
  if (terbuka < 1) { gambarOrbit(true, 1 - terbuka); gambarElektron(true, 1 - terbuka); }
  c.globalAlpha = 1;
}
