// Monitor pasien 3D EMAS (24 Des 2026). Digambar langsung di <canvas> 2D: bentuk buatan sendiri, tanpa pustaka, tanpa berkas gambar.
/*
   Model.gambar(ctx, W, H, pose, t)
   pose: yaw, pitch (radian), z (perbesaran), urai (0 utuh .. 1 terurai), fx, fy, fz (titik yang ditengahkan), dx, dy (geser, bagian dari W/H),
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

  const CANG = [226, 238, 236], PAPAN = [10, 88, 82], KACA = [16, 38, 42], BATERAI = [38, 98, 255];
  const BINGKAI = tepi(300, 212, 26), LUBANG = tepi(222, 164, 10, -27, -5);

  /** Gelombang layar: y (−1..1) pada fase u (0..1). */
  const detak = (u) => { const g = (c, w, a) => a * Math.exp(-(((u - c) / w) ** 2)); return g(0.2, 0.035, 0.16) + g(0.315, 0.011, -0.2) + g(0.345, 0.014, 1) + g(0.38, 0.013, -0.34) + g(0.58, 0.05, 0.26); };
  const nadi = (u) => Math.exp(-(((u - 0.28) / 0.12) ** 2)) + 0.42 * Math.exp(-(((u - 0.56) / 0.1) ** 2));

  function layar(k, t) {
    const { ctx, jalur, di } = k, x0 = -132, x1 = 34;
    ctx.strokeStyle = "rgba(94,234,212,.09)"; ctx.lineWidth = k.s * 0.7;
    for (let y = -74; y <= 66; y += 14) { jalur([[x0, y], [x1, y]]); ctx.stroke(); }
    const garis = (f, yc, amp, n, cepat, warna) => {
      const kepala = (t * cepat) % 1, p = [];
      for (let i = 0; i <= 130; i++) {
        const u = i / 130; let jeda = kepala - u; if (jeda < 0) jeda += 1;
        if (jeda > 0.95) { if (p.length > 1) { jalur(p); ctx.stroke(); } p.length = 0; continue; }
        ctx.strokeStyle = warna; ctx.lineWidth = k.s * 1.9; ctx.lineJoin = "round"; ctx.lineCap = "round";
        p.push([x0 + u * (x1 - x0), yc - f((u * n) % 1) * amp]);
      }
      if (p.length > 1) { jalur(p); ctx.stroke(); }
    };
    garis(detak, -38, 28, 3, 0.26, "#5eead4");
    garis(nadi, 18, 22, 3, 0.26, "#7dd3fc");
    garis((u) => Math.sin(u * 2 * PI) * 0.5 + 0.5, 62, 18, 2, 0.14, "#c4b5fd");
    const angka = (y, a, b, w) => di(60, y, (c) => { c.fillStyle = w; c.textAlign = "center"; c.font = "600 30px Inter, system-ui, sans-serif"; c.fillText(a, 0, 8); c.font = "500 9.5px Inter, system-ui, sans-serif"; c.globalAlpha *= 0.8; c.fillText(b, 0, 21); });
    angka(-50, "78", "Nadi", "#5eead4"); angka(4, "98", "SpO₂ %", "#7dd3fc"); angka(52, "18", "Napas", "#c4b5fd");
    ctx.fillStyle = "rgba(255,255,255,.05)"; jalur([[-138, -87], [-20, -87], [-96, 77], [-138, 77]], true); ctx.fill();
  }

  function papan(k) {
    const { ctx, jalur, di } = k;
    ctx.strokeStyle = "rgba(153,246,228,.42)"; ctx.lineWidth = k.s * 1.3; ctx.lineJoin = "round";
    const X = [-90, -36, 18, 72];
    X.forEach((x, i) => { const tx = -36 + i * 18; jalur([[x, -26], [x, 0 + (i % 2) * 6], [tx, 8 + (i % 2) * 6], [tx, 24]]); ctx.stroke(); });
    for (let i = 0; i < 7; i++) { jalur([[-122, -66 + i * 7], [-108 - i, -66 + i * 7]]); ctx.stroke(); jalur([[60, 30 + i * 7], [112, 30 + i * 7]]); ctx.stroke(); }
    ctx.fillStyle = "#e9c46a"; [[-122, -78], [122, -78], [-122, 78], [122, 78]].forEach(([x, y]) => { jalur(tepi(9, 9, 4.4, x, y, 3), true); ctx.fill(); });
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
    // stiker QR
    ctx.fillStyle = "#fff"; jalur(tepi(44, 54, 5, 116, -62, 3), true); ctx.fill();
    di(98, -84, (c) => {
      c.fillStyle = "#0a2327"; const u = 36 / 11;
      POLA.forEach(([x, y]) => c.fillRect(x * u, y * u, u * 1.04, u * 1.04));
      [[0, 0], [8, 0], [0, 8]].forEach(([x, y]) => { c.fillRect(x * u, y * u, 3 * u, 3 * u); c.fillStyle = "#fff"; c.fillRect((x + 0.75) * u, (y + 0.75) * u, 1.5 * u, 1.5 * u); c.fillStyle = "#0a2327"; });
      c.font = "700 7.5px Inter, system-ui, sans-serif"; c.textAlign = "center"; c.fillText("EMAS", 18, 45);
    });
    // stiker kalibrasi
    ctx.fillStyle = "#0e9f8e"; jalur(tepi(30, 30, 14.9, 116, -10, 8), true); ctx.fill();
    di(116, -10, (c) => { c.strokeStyle = "#fff"; c.lineWidth = 3; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(-6, 0.5); c.lineTo(-1.5, 5); c.lineTo(6.5, -4.5); c.stroke(); });
    // tombol
    [66, 82].forEach((y, i) => { ctx.fillStyle = i ? "#c5d6d3" : "#b5cac7"; jalur(tepi(36, 10, 4.9, 116, y, 4), true); ctx.fill(); });
    di(-132, 95, (c) => { c.fillStyle = "#45625f"; c.font = "700 11px Inter, system-ui, sans-serif"; c.fillText("Monitor pasien", 0, 0); });
    ctx.fillStyle = "#22c5a8"; jalur(tepi(6, 6, 2.9, 78, 91.5, 3), true); ctx.fill();
  }

  // Lempeng dari belakang ke depan. g = geser maju mundur saat terurai, x = geser ke samping saat terurai (supaya suku cadang tidak tertutup papan).
  const LEMPENG = [
    { z: [-46, -26], t: tepi(136, 66, 26, 0, -116), l: tepi(100, 34, 13, 0, -119), w: [150, 178, 175], g: -250 },
    { z: [-50, 18], t: BINGKAI, w: CANG, g: -250, muka(k) { const { ctx, jalur } = k; ctx.fillStyle = "#9fb8b5"; jalur(tepi(278, 190, 17), true); ctx.fill(); ctx.strokeStyle = "rgba(20,60,60,.22)"; ctx.lineWidth = k.s * 3; for (let i = 0; i < 6; i++) { k.jalur([[70 + i * 9, -60], [70 + i * 9, 10]]); ctx.stroke(); } } },
    { z: [-13, 3], t: tepi(150, 84, 10, -46, 34), w: BATERAI, g: -120, x: 105, muka(k) { k.di(-46, 34, (c) => { c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "700 17px Inter, system-ui, sans-serif"; c.fillText("Baterai", 0, 0); c.font = "500 10px Inter, system-ui, sans-serif"; c.fillText("Stok 4. Batas 2.", 0, 17); }); } },
    { z: [4, 9], t: tepi(268, 180, 12), w: PAPAN, g: -5, muka: papan },
    { z: [10, 17], t: tepi(240, 178, 12, -27, -5), w: KACA, g: 115, muka: layar },
    { z: [18, 38], t: BINGKAI, l: LUBANG, w: CANG, g: 230, muka: rangka },
    { z: [38, 52], t: tepi(36, 36, 17.9, 116, 36, 8), w: [203, 220, 217], g: 230, muka(k) { k.ctx.fillStyle = "#5f7f7b"; k.jalur(tepi(4, 13, 1.9, 116, 27, 3), true); k.ctx.fill(); } },
  ];

  let cadangan = null; // kanvas kedua, hanya dipakai saat papan atau rangka depan dibuat tembus
  function gambar(utama, W, H, pose, t) {
    let ctx = utama;
    const { yaw = 0, pitch = 0, z = 1, urai = 0, fx = 0, fy = 0, fz = 0, dx = 0, dy = 0, bayang = 1, tembus = 0, buka = 0 } = pose;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const Z = z * Math.min(W / 400, H / 330);
    const putar = (x, y, q) => { const x1 = x * cy + q * sy, z1 = -x * sy + q * cy; return [x1, y * cp + z1 * sp, -y * sp + z1 * cp]; };
    const f0 = putar(fx, fy, fz), ox = W * (0.5 + dx), oy = H * (0.5 + dy);
    const pr = (x, y, q) => { const p = putar(x, y, q), s = (F / (F - (p[2] - f0[2]))) * Z; return [ox + (p[0] - f0[0]) * s, oy + (p[1] - f0[1]) * s]; };
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1;

    if (bayang > 0) { // bayangan lantai
      const p = pr(0, 128, 0), rx = (150 * Math.abs(cy) + (60 + 270 * urai) * Math.abs(sy)) * Z * 1.15, ry = 20 * Z;
      ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(3,40,44,${0.34 * bayang})`); g.addColorStop(1, "rgba(3,40,44,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 2 * PI); ctx.fill(); ctx.restore();
    }
    const alpha = (i) => Math.max(0, Math.min(1, (i > 3 ? 1 - tembus : 1) * (i > 2 ? 1 - buka : 1)));
    const tempel = () => { if (ctx === utama) return; utama.globalAlpha = alphaKini; utama.drawImage(ctx.canvas, 0, 0); utama.globalAlpha = 1; ctx = utama; };
    let alphaKini = 1;
    for (let i = 0; i < LEMPENG.length; i++) {
      const l = LEMPENG[i], al = alpha(i);
      if (i === 3 || i === 4) tempel(); // papan (3) dan rangka depan (4 ke atas) masing-masing satu lapis tembus
      if (al < 0.01) continue;
      if ((i === 3 || i === 4) && al < 0.99 && typeof document !== "undefined") {
        alphaKini = al;
        cadangan ||= document.createElement("canvas").getContext("2d");
        if (cadangan.canvas.width !== W || cadangan.canvas.height !== H) { cadangan.canvas.width = W; cadangan.canvas.height = H; } else { cadangan.setTransform(1, 0, 0, 1, 0, 0); cadangan.clearRect(0, 0, W, H); }
        ctx = cadangan;
      }
      const gx = (l.x || 0) * urai, pl = (x, y, q) => pr(x + gx, y, q);
      const z0 = l.z[0] + l.g * urai, z1 = l.z[1] + l.g * urai;
      const jalur = (p, tutup, q = z1) => { ctx.beginPath(); p.forEach(([x, y], i) => { const a = pl(x, y, q); i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1]); }); if (tutup) ctx.closePath(); };
      const sisi = (p, dalam) => { // dinding samping yang menghadap kamera
        for (let i = 0; i < p.length; i++) {
          const a = p[i], b = p[(i + 1) % p.length], ex = b[0] - a[0], ey = b[1] - a[1], e = Math.hypot(ex, ey); if (e < 0.01) continue;
          const m = dalam ? -1 : 1, n = putar((ey / e) * m, (-ex / e) * m, 0), c = putar(a[0] + gx, a[1], (z0 + z1) / 2);
          if (n[0] * -(c[0] - f0[0]) + n[1] * -(c[1] - f0[1]) + n[2] * (F - (c[2] - f0[2])) <= 0) continue;
          const k = 0.6 + 0.42 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
          const q = [pl(a[0], a[1], z0), pl(b[0], b[1], z0), pl(b[0], b[1], z1), pl(a[0], a[1], z1)];
          ctx.beginPath(); q.forEach((v, j) => (j ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]))); ctx.closePath();
          ctx.fillStyle = ctx.strokeStyle = rgb(l.w, dalam ? k * 0.82 : k); ctx.lineWidth = 0.8; ctx.fill(); ctx.stroke();
        }
      };
      if (l.l) sisi(l.l, true);
      sisi(l.t, false);
      const a = pl(-150, -106, z1), b = pl(150, 106, z1), g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, rgb(l.w, 1.09)); g.addColorStop(1, rgb(l.w, 0.93)); ctx.fillStyle = g;
      ctx.beginPath(); [l.t, l.l].forEach((p) => { if (!p) return; p.forEach(([x, y], i) => { const v = pl(x, y, z1); i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]); }); ctx.closePath(); });
      ctx.fill("evenodd");
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = Math.max(0.6, Z * 0.8); jalur(l.t, true); ctx.stroke(); // tepi terang
      if (l.muka) l.muka({ ctx, s: Z, jalur, di(x, y, fn) {
        const o = pl(x, y, z1), u = pl(x + 1, y, z1), v = pl(x, y + 1, z1);
        ctx.save(); ctx.setTransform(u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]); fn(ctx); ctx.restore();
      } }, t);
    }
    tempel();
  }
  return { gambar };
})();
