// Monitor pasien 3D EMAS. Digambar langsung di <canvas> 2D, tanpa pustaka. Muka dan layarnya foto monitor GE CARESCAPE B650 milik RSUD
// (foto Aly, 25 Des 2026; stiker, nomor seri, dan latar sudah dihapus). Isi alat (papan nilai, baterai) tetap ilustrasi.
/*
   Model.gambar(ctx, W, H, pose, t)
   pose: yaw, pitch (radian), z (perbesaran), urai (0 utuh .. 1 terurai), fx, fy, fz (titik yang ditengahkan), dx, dy (geser, bagian dari W/H),
   kawan (0 tidak ada .. 1 monitor berdiri di tiang, CARESCAPE ONE terpasang di bawahnya),
   tembus (0 utuh .. 1 rangka depan dan layar hilang, papan nilai terlihat), buka (0 utuh .. 1 papan nilai ikut hilang, suku cadang terlihat) */
export const Model = (() => {
  const PI = Math.PI, F = 1500;
  const L = (() => { const v = [-0.45, -0.68, 0.58], n = Math.hypot(...v); return v.map((a) => a / n); })();

  /** Tepi persegi bersudut bulat, searah jarum jam (y ke bawah). */
  function tepi(w, h, r, cx = 0, cy = 0, n = 6) {
    const p = [], s = [[cx + w / 2 - r, cy - h / 2 + r, -PI / 2], [cx + w / 2 - r, cy + h / 2 - r, 0], [cx - w / 2 + r, cy + h / 2 - r, PI / 2], [cx - w / 2 + r, cy - h / 2 + r, PI]];
    for (const [x, y, a] of s) for (let i = 0; i <= n; i++) { const t = a + (i / n) * (PI / 2); p.push([x + Math.cos(t) * r, y + Math.sin(t) * r]); }
    return p;
  }
  const rgb = (c, k = 1, a = 1) => `rgba(${c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(",")},${a})`;

  // Pola stiker: hiasan mirip kode, bukan kode sungguhan.
  const POLA = (() => { const o = []; let s = 7; for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { s = (s * 73 + 41) % 1009; const sudut = (x < 4 && y < 4) || (x > 6 && y < 4) || (x < 4 && y > 6); if (!sudut && s % 2) o.push([x, y]); } return o; })();

  const CANG = [226, 229, 231], PAPAN = [10, 88, 82], KACA = [15, 21, 28], BATERAI = [38, 98, 255];
  // Garis tepi muka monitor, dijiplak dari foto yang sudah diluruskan (1 satuan = 4,35 piksel foto).
  const BINGKAI = [[-132.4,-103.6],[-132.1,-106.9],[-131.1,-110.1],[-129.6,-113.1],[-127.4,-115.7],[-124.9,-117.8],[-121.9,-119.4],[-118.7,-120.3],[-115.4,-120.6],[-101.6,-122.9],[-76.1,-124.9],[-50.6,-126.3],[-25.0,-127.1],[0.5,-127.4],[26.0,-127.1],[51.5,-126.3],[77.1,-124.8],[102.6,-122.8],[116.5,-120.5],[119.8,-120.2],[123.0,-119.2],[125.9,-117.7],[128.5,-115.6],[130.6,-113.0],[132.2,-110.0],[133.2,-106.8],[133.5,-103.5],[133.9,103.2],[133.6,106.6],[132.6,109.8],[131.0,112.7],[128.9,115.3],[126.3,117.4],[123.4,119.0],[120.2,119.9],[116.9,120.3],[102.6,122.6],[77.1,124.6],[51.6,126.0],[26.1,126.9],[0.6,127.2],[-24.9,126.9],[-50.4,126.1],[-75.9,124.7],[-101.4,122.7],[-116.7,120.3],[-120.1,120.0],[-123.3,119.0],[-126.2,117.4],[-128.8,115.3],[-130.9,112.7],[-132.5,109.8],[-133.4,106.6],[-133.8,103.3]];
  const LUBANG = tepi(234.4, 175, 1.5, 0, -10.9, 2);

  /** Foto muka: { rangka, layar, cs1 }, diisi lewat Model.foto(). Sebelum termuat, alat digambar polos. */
  const foto = {};
  /** Tempel gambar pada bidang datar x0..x1, y0..y1. Dibagi petak kecil supaya ikut perspektif. */
  function tempelFoto(k, g, x0, y0, x1, y1, nx = 12, ny = 10) {
    const { ctx, titik } = k, dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, sw = g.naturalWidth / nx, sh = g.naturalHeight / ny;
    ctx.save(); ctx.imageSmoothingQuality = "high";
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * dx, y = y0 + j * dy, o = titik(x, y), u = titik(x + dx, y), v = titik(x, y + dy);
      const lx = i < nx - 1 ? 1.5 : 0, ly = j < ny - 1 ? 1.5 : 0; // tumpang sedikit supaya sambungan petak tidak terlihat
      ctx.setTransform((u[0] - o[0]) / sw, (u[1] - o[1]) / sw, (v[0] - o[0]) / sh, (v[1] - o[1]) / sh, o[0], o[1]);
      ctx.drawImage(g, i * sw, j * sh, sw + lx, sh + ly, 0, 0, sw + lx, sh + ly);
    }
    ctx.restore();
  }

  function layar(k, t) {
    const { ctx, jalur } = k;
    if (foto.layar) tempelFoto(k, foto.layar, -117.8, -99.1, 117.8, 77.5);
    // Kilau kaca yang lewat pelan. Angka di layar tidak digerakkan: monitornya memang tidak terpasang ke pasien.
    const x = -230 + ((t * 0.09) % 1) * 460, jepit = (v) => Math.max(-117, Math.min(117, v));
    ctx.fillStyle = "rgba(255,255,255,.045)"; jalur([[jepit(x), -98], [jepit(x + 62), -98], [jepit(x + 14), 76], [jepit(x - 48), 76]], true); ctx.fill();
  }

  function papan(k) {
    const { ctx, jalur, di } = k;
    ctx.strokeStyle = "rgba(153,246,228,.42)"; ctx.lineWidth = k.s * 1.3; ctx.lineJoin = "round";
    const X = [-90, -36, 18, 72];
    X.forEach((x, i) => { const tx = -36 + i * 18; jalur([[x, -26], [x, 0 + (i % 2) * 6], [tx, 8 + (i % 2) * 6], [tx, 24]]); ctx.stroke(); });
    for (let i = 0; i < 7; i++) { jalur([[-119, -66 + i * 7], [-108 - i, -66 + i * 7]]); ctx.stroke(); jalur([[60, 30 + i * 7], [112, 30 + i * 7]]); ctx.stroke(); }
    ctx.fillStyle = "#e9c46a"; [[-117, -80], [117, -80], [-117, 80], [117, 80]].forEach(([x, y]) => { jalur(tepi(9, 9, 4.4, x, y, 3), true); ctx.fill(); });
    const N = [["F", "7"], ["A", "3"], ["M", "3"], ["H", "2"]];
    X.forEach((x, i) => {
      ctx.fillStyle = "rgba(0,0,0,.28)"; jalur(tepi(42, 42, 6, x + 2.5, -44 + 3.5, 3), true); ctx.fill();
      ctx.fillStyle = i === 3 ? "#ff6b57" : "#0a2327"; jalur(tepi(42, 42, 6, x, -44, 3), true); ctx.fill();
      di(x, -44, (c) => { c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "700 20px Inter, system-ui, sans-serif"; c.fillText(N[i][1], 0, 5); c.font = "600 9.5px Inter, system-ui, sans-serif"; c.fillText(N[i][0], 0, 16); });
    });
    ctx.fillStyle = "rgba(0,0,0,.3)"; jalur(tepi(92, 58, 9, -6, 55, 4), true); ctx.fill();
    ctx.fillStyle = "#f4fffd"; jalur(tepi(92, 58, 9, -9, 51, 4), true); ctx.fill();
    di(-9, 51, (c) => { c.textAlign = "center"; c.fillStyle = "#063b3a"; c.font = "800 36px Inter, system-ui, sans-serif"; c.fillText("15", 0, 7); c.font = "600 10px Inter, system-ui, sans-serif"; c.fillText("Nilai EM", 0, 21); });
  }

  function rangka(k) {
    const { ctx, jalur, di } = k;
    if (foto.rangka) tempelFoto(k, foto.rangka, -136.2, -129, 136.2, 129);
    // stiker QR EMAS (contoh, bukan kode sungguhan) di tempat kosong bawah layar
    ctx.fillStyle = "rgba(20,30,34,.16)"; jalur(tepi(31, 37, 3.4, 58.6, 103.8, 3), true); ctx.fill();
    ctx.fillStyle = "#fff"; jalur(tepi(31, 37, 3.4, 58, 103, 3), true); ctx.fill();
    di(45.76, 88, (c) => {
      c.scale(0.68, 0.68); c.fillStyle = "#0a2327"; const u = 36 / 11;
      POLA.forEach(([x, y]) => c.fillRect(x * u, y * u, u * 1.04, u * 1.04));
      [[0, 0], [8, 0], [0, 8]].forEach(([x, y]) => { c.fillRect(x * u, y * u, 3 * u, 3 * u); c.fillStyle = "#fff"; c.fillRect((x + 0.75) * u, (y + 0.75) * u, 1.5 * u, 1.5 * u); c.fillStyle = "#0a2327"; });
      c.font = "700 7.5px Inter, system-ui, sans-serif"; c.textAlign = "center"; c.fillText("EMAS", 18, 45);
    });
    // stiker kalibrasi (contoh)
    ctx.fillStyle = "#0e9f8e"; jalur(tepi(27, 27, 13.4, 22, 103, 8), true); ctx.fill();
    di(22, 103, (c) => { c.strokeStyle = "#fff"; c.lineWidth = 2.7; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(-5.4, 0.5); c.lineTo(-1.3, 4.5); c.lineTo(5.9, -4); c.stroke(); });
  }

  // Lempeng dari belakang ke depan. g = geser maju mundur saat terurai, x = geser ke samping saat terurai (supaya suku cadang tidak tertutup papan).
  const LEMPENG = [
    { z: [-46, -8], t: tepi(226, 200, 34, 0, -36.5), w: [205, 209, 212], g: -250 },
    { z: [-50, 18], t: BINGKAI, w: CANG, g: -250, muka(k) { const { ctx, jalur } = k; ctx.fillStyle = "#aeb7bb"; jalur(tepi(248, 218, 24), true); ctx.fill(); ctx.strokeStyle = "rgba(20,60,60,.22)"; ctx.lineWidth = k.s * 3; for (let i = 0; i < 6; i++) { k.jalur([[70 + i * 9, -60], [70 + i * 9, 10]]); ctx.stroke(); } } },
    { z: [-13, 3], t: tepi(150, 84, 10, -30, 34), w: BATERAI, g: -120, x: 105, muka(k) { k.di(-30, 34, (c) => { c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "700 17px Inter, system-ui, sans-serif"; c.fillText("Baterai", 0, 0); c.font = "500 10px Inter, system-ui, sans-serif"; c.fillText("Stok 4. Batas 2.", 0, 17); }); } },
    { z: [4, 9], t: tepi(250, 184, 12), w: PAPAN, g: -5, muka: papan },
    { z: [24, 36.6], t: tepi(237, 178, 3, 0, -10.8, 2), w: KACA, g: 115, muka: layar },
    { z: [18, 38], dangkal: 1.8, t: BINGKAI, l: LUBANG, w: CANG, g: 230, muka: rangka },
  ];

  // CARESCAPE ONE (CS1) di bawah monitor pada tiang yang sama, memakai foto unit di ambulans RSUD. Pegangannya berlubang.
  const CS1 = { x: -8, y: 203, z: 30, lebar: 186, tinggi: 104.3 };
  const LEMPENG_CS1 = {
    z: [-34, 0], g: 0, t: tepi(CS1.lebar, CS1.tinggi, 13.5), w: [228, 231, 233],
    l: tepi(19, 91.6, 5, -65.4, 0.2), // lubang pegangan, sama dengan bagian tembus pada foto
    muka(k) {
      k.ctx.fillStyle = "#0e1014"; k.jalur(tepi(144, 92.6, 6, 18, 0), true); k.ctx.fill(); // kaca gelap di bawah foto
      if (foto.cs1) tempelFoto(k, foto.cs1, -CS1.lebar / 2, -CS1.tinggi / 2, CS1.lebar / 2, CS1.tinggi / 2, 8, 5);
    },
  };

  // Tiang penyangga: gambar sendiri, polos. Digambar sebelum monitor karena berada di belakangnya.
  const LOGAM = [176, 182, 187], LANTAI = 300;
  const TIANG = [
    { z: [-74, 44], g: 0, t: tepi(140, 9, 4, 0, LANTAI - 5), w: [150, 157, 162] }, // kaki
    { z: [-28, -8], g: 0, t: tepi(24, LANTAI - 128, 2, 0, 128 + (LANTAI - 137) / 2, 2), w: LOGAM },
    { z: [-42, 16], g: 0, t: tepi(92, 11, 4, 0, 131.5), w: [128, 135, 141] }, // dudukan monitor
  ];

  let cadangan = null; // kanvas kedua, hanya dipakai saat papan atau rangka depan dibuat tembus
  function gambar(utama, W, H, pose, t) {
    let ctx = utama;
    const { yaw = 0, pitch = 0, z = 1, urai = 0, fx = 0, fy = 0, fz = 0, dx = 0, dy = 0, bayang = 1, tembus = 0, buka = 0, kawan = 0 } = pose;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const Z = z * Math.min(W / 400, H / 330);
    const putar = (x, y, q) => { const x1 = x * cy + q * sy, z1 = -x * sy + q * cy; return [x1, y * cp + z1 * sp, -y * sp + z1 * cp]; };
    const f0 = putar(fx, fy, fz), ox = W * (0.5 + dx), oy = H * (0.5 + dy);
    const pr = (x, y, q) => { const p = putar(x, y, q), s = (F / (F - (p[2] - f0[2]))) * Z; return [ox + (p[0] - f0[0]) * s, oy + (p[1] - f0[1]) * s]; };
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1;

    const bayangan = (p, rx, ry, kuat) => {
      if (kuat < 0.004) return;
      ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(3,40,44,${kuat})`); g.addColorStop(1, "rgba(3,40,44,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 2 * PI); ctx.fill(); ctx.restore();
    };
    bayangan(pr(0, 140, 0), (150 * Math.abs(cy) + (60 + 270 * urai) * Math.abs(sy)) * Z * 1.15, 20 * Z, 0.34 * bayang * (1 - kawan)); // di bawah monitor
    bayangan(pr(0, LANTAI + 3, -15), (118 * Math.abs(cy) + 84 * Math.abs(sy)) * Z * 1.15, 24 * Z, 0.36 * bayang * kawan); // di bawah kaki tiang
    const alpha = (i) => Math.max(0, Math.min(1, (i > 3 ? 1 - tembus : 1) * (i > 2 ? 1 - buka : 1)));
    const tempel = () => { if (ctx === utama) return; utama.globalAlpha = alphaKini; utama.drawImage(ctx.canvas, 0, 0); utama.globalAlpha = 1; ctx = utama; };
    let alphaKini = 1;
    const siapkan = () => {
      cadangan ||= document.createElement("canvas").getContext("2d");
      if (cadangan.canvas.width !== W || cadangan.canvas.height !== H) { cadangan.canvas.width = W; cadangan.canvas.height = H; } else { cadangan.setTransform(1, 0, 0, 1, 0, 0); cadangan.clearRect(0, 0, W, H); }
      ctx = cadangan;
    };
    const denganKawan = (isi) => { // tiang dan CS1 muncul atau hilang bersama
      if (kawan < 0.01) return;
      if (kawan < 0.99 && typeof document !== "undefined") { alphaKini = kawan; siapkan(); }
      isi(); tempel();
    };
    denganKawan(() => TIANG.forEach((l) => lempeng(l, 0, 0, 0)));
    for (let i = 0; i < LEMPENG.length; i++) {
      const l = LEMPENG[i], al = alpha(i);
      if (i === 3 || i === 4) tempel(); // papan (3) dan rangka depan (4 ke atas) masing-masing satu lapis tembus
      if (al < 0.01 || ((i === 2 || i === 3) && urai + tembus + buka < 0.01)) continue; // isi alat tidak digambar saat alat utuh
      if ((i === 3 || i === 4) && al < 0.99 && typeof document !== "undefined") {
        alphaKini = al;
        siapkan();
      }
      lempeng(l, (l.x || 0) * urai, 0, l.g * urai);
    }
    tempel();
    denganKawan(() => lempeng(LEMPENG_CS1, CS1.x, CS1.y, CS1.z));

    function lempeng(l, gx, gy, gz) {
      const pl = (x, y, q) => pr(x + gx, y + gy, q);
      const z0 = l.z[0] + gz, z1 = l.z[1] + gz;
      const jalur = (p, tutup, q = z1) => { ctx.beginPath(); p.forEach(([x, y], i) => { const a = pl(x, y, q); i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1]); }); if (tutup) ctx.closePath(); };
      const zl = l.dangkal ? Math.max(z0, z1 - l.dangkal - 60 * urai) : z0; // saat utuh, layar hampir rata dengan bingkai seperti di foto
      const sisi = (p, dalam, z0 = l.z[0] + gz) => { // dinding samping yang menghadap kamera
        for (let i = 0; i < p.length; i++) {
          const a = p[i], b = p[(i + 1) % p.length], ex = b[0] - a[0], ey = b[1] - a[1], e = Math.hypot(ex, ey); if (e < 0.01) continue;
          const m = dalam ? -1 : 1, n = putar((ey / e) * m, (-ex / e) * m, 0), c = putar(a[0] + gx, a[1] + gy, (z0 + z1) / 2);
          if (n[0] * -(c[0] - f0[0]) + n[1] * -(c[1] - f0[1]) + n[2] * (F - (c[2] - f0[2])) <= 0) continue;
          const k = 0.6 + 0.42 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
          const q = [pl(a[0], a[1], z0), pl(b[0], b[1], z0), pl(b[0], b[1], z1), pl(a[0], a[1], z1)];
          ctx.beginPath(); q.forEach((v, j) => (j ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]))); ctx.closePath();
          ctx.fillStyle = ctx.strokeStyle = rgb(l.w, dalam ? k * 0.82 : k); ctx.lineWidth = 0.8; ctx.fill(); ctx.stroke();
        }
      };
      if (l.l) sisi(l.l, true, zl);
      sisi(l.t, false);
      const a = pl(-150, -106, z1), b = pl(150, 106, z1), g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, rgb(l.w, 1.09)); g.addColorStop(1, rgb(l.w, 0.93)); ctx.fillStyle = g;
      ctx.beginPath(); [l.t, l.l].forEach((p) => { if (!p) return; p.forEach(([x, y], i) => { const v = pl(x, y, z1); i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]); }); ctx.closePath(); });
      ctx.fill("evenodd");
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = Math.max(0.6, Z * 0.8); jalur(l.t, true); ctx.stroke(); // tepi terang
      if (l.muka) l.muka({ ctx, s: Z, jalur, titik: (x, y) => pl(x, y, z1), di(x, y, fn) {
        const o = pl(x, y, z1), u = pl(x + 1, y, z1), v = pl(x, y + 1, z1);
        ctx.save(); ctx.setTransform(u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]); fn(ctx); ctx.restore();
      } }, t);
    }
  }
  return { gambar, foto: (f) => Object.assign(foto, f) };
})();
