"use client";
import { useEffect, useRef, useState } from "react";

/** Coretan yang tetap muat setelah lebar kotak berubah: mengecil ikut kotak, tidak pernah dibesarkan. */
export function muatkanCoretan(coretan: { x: number; y: number }[][], rasio: number) {
  return rasio < 1 ? coretan.map((g) => g.map((t) => ({ x: t.x * rasio, y: t.y * rasio }))) : coretan;
}

/**
 * Kotak tanda tangan coretan (jari / stilus / tetikus). Memberi PNG lewat onUbah saat goresan selesai;
 * null bila kotak dikosongkan. Dipakai pelapor tanpa akun saat melapor kerusakan.
 */
export function TtdCoret({ onUbah, label = "Tanda tangan pelapor", ket = "Goreskan tanda tangan dengan jari di kotak ini." }: { onUbah: (png: Blob | null) => void; label?: string; ket?: string }) {
  const kanvas = useRef<HTMLCanvasElement>(null);
  const menggores = useRef(false);
  const titik = useRef<{ x: number; y: number } | null>(null);
  const coretan = useRef<{ x: number; y: number }[][]>([]); // disimpan agar bisa digambar ulang saat lebar kotak berubah
  const [terisi, setTerisi] = useState(false);

  useEffect(() => {
    const c = kanvas.current;
    if (!c) return;
    let lebar = -1;
    const atur = () => {
      const r = c.getBoundingClientRect();
      const baru = Math.round(r.width);
      if (!baru || baru === lebar) return; // tinggi tetap; hanya lebar yang mengubah kanvas. 0 = sedang tersembunyi
      if (lebar > 0) coretan.current = muatkanCoretan(coretan.current, baru / lebar);
      lebar = baru;
      const skala = window.devicePixelRatio || 1;
      c.width = Math.round(r.width * skala); c.height = Math.round(r.height * skala);
      const g = c.getContext("2d");
      if (!g) return;
      g.setTransform(skala, 0, 0, skala, 0, 0);
      g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#0f172a";
      for (const [awal, ...sisa] of coretan.current) {
        g.beginPath(); g.arc(awal.x, awal.y, 1.1, 0, Math.PI * 2); g.fillStyle = "#0f172a"; g.fill();
        g.beginPath(); g.moveTo(awal.x, awal.y); for (const t of sisa) g.lineTo(t.x, t.y); g.stroke();
      }
      if (coretan.current.length) c.toBlob((b) => onUbah(b), "image/png"); else { setTerisi(false); onUbah(null); }
    };
    atur();
    // Kotak bisa tersembunyi saat dimuat (langkah formulir) atau berubah lebar (tablet diputar, HP lipat dibuka).
    const ro = new ResizeObserver(atur);
    ro.observe(c);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const posisi = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const mulai = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    menggores.current = true; titik.current = posisi(e); coretan.current.push([titik.current]);
    const g = e.currentTarget.getContext("2d"); const p = titik.current;
    if (g && p) { g.beginPath(); g.arc(p.x, p.y, 1.1, 0, Math.PI * 2); g.fillStyle = "#0f172a"; g.fill(); }
  };
  const gerak = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!menggores.current) return;
    const g = e.currentTarget.getContext("2d"); const a = titik.current, b = posisi(e);
    if (g && a) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    titik.current = b; coretan.current[coretan.current.length - 1]?.push(b);
  };
  const selesai = () => {
    if (!menggores.current) return;
    menggores.current = false; titik.current = null; setTerisi(true);
    kanvas.current?.toBlob((b) => onUbah(b), "image/png");
  };
  const hapus = () => {
    const c = kanvas.current; const g = c?.getContext("2d");
    if (c && g) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); }
    coretan.current = []; setTerisi(false); onUbah(null);
  };

  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>{label}</span>
        <button type="button" onClick={hapus} disabled={!terisi} className="rounded-md border px-2 py-0.5 text-xs disabled:opacity-40">Hapus coretan</button>
      </div>
      <canvas
        ref={kanvas}
        onPointerDown={mulai} onPointerMove={gerak} onPointerUp={selesai} onPointerCancel={selesai} onPointerLeave={selesai}
        aria-label={label} role="img"
        style={{ touchAction: "none", width: "100%", height: 150, background: "#fff", border: "1px dashed #94a3b8", borderRadius: 12, cursor: "crosshair" }}
      />
      <span className="text-xs opacity-70">{terisi ? "Tanda tangan siap dikirim bersama laporan." : ket}</span>
    </div>
  );
}
