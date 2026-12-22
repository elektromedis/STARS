"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Kotak tanda tangan coretan (jari / stilus / tetikus). Memberi PNG lewat onUbah saat goresan selesai;
 * null bila kotak dikosongkan. Dipakai pelapor tanpa akun saat melapor kerusakan.
 */
export function TtdCoret({ onUbah, label = "Tanda tangan pelapor", ket = "Goreskan tanda tangan dengan jari di kotak ini." }: { onUbah: (png: Blob | null) => void; label?: string; ket?: string }) {
  const kanvas = useRef<HTMLCanvasElement>(null);
  const menggores = useRef(false);
  const titik = useRef<{ x: number; y: number } | null>(null);
  const [terisi, setTerisi] = useState(false);

  useEffect(() => {
    const c = kanvas.current;
    if (!c) return;
    let lebar = -1;
    const atur = () => {
      const r = c.getBoundingClientRect();
      if (Math.round(r.width) === lebar) return; // tinggi tetap; hanya lebar yang mengubah kanvas
      lebar = Math.round(r.width);
      const skala = window.devicePixelRatio || 1;
      c.width = Math.round(r.width * skala); c.height = Math.round(r.height * skala);
      const g = c.getContext("2d");
      if (!g) return;
      g.setTransform(skala, 0, 0, skala, 0, 0);
      g.lineWidth = 2.4; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#0f172a";
      setTerisi(false); onUbah(null); // kanvas baru kosong: minta goresan ulang
    };
    atur();
    // Kotak bisa tersembunyi saat dimuat (langkah formulir) atau berubah lebar (rotasi layar).
    const ro = new ResizeObserver(atur);
    ro.observe(c);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const posisi = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const mulai = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    menggores.current = true; titik.current = posisi(e);
    const g = e.currentTarget.getContext("2d"); const p = titik.current;
    if (g && p) { g.beginPath(); g.arc(p.x, p.y, 1.1, 0, Math.PI * 2); g.fillStyle = "#0f172a"; g.fill(); }
  };
  const gerak = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!menggores.current) return;
    const g = e.currentTarget.getContext("2d"); const a = titik.current, b = posisi(e);
    if (g && a) { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    titik.current = b;
  };
  const selesai = () => {
    if (!menggores.current) return;
    menggores.current = false; titik.current = null; setTerisi(true);
    kanvas.current?.toBlob((b) => onUbah(b), "image/png");
  };
  const hapus = () => {
    const c = kanvas.current; const g = c?.getContext("2d");
    if (c && g) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); }
    setTerisi(false); onUbah(null);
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
