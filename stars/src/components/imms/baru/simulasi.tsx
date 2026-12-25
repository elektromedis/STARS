"use client";

import { useState } from "react";
import { hitungEm, labelInterval } from "@/lib/imms-hitung";
import { AMBANG_EM, faktorRiwayat, FUNGSI_ALAT, KEBUTUHAN_PEMELIHARAAN, labelPilihan, RISIKO_FISIK } from "@/lib/risiko-who";
import { GambarAlat } from "./gambar-alat";
import { KALENDER_CONTOH, SIMULASI_AWAL, type SkorSimulasi } from "./isi";

const urut = (i: number) => ({ "--i": i }) as React.CSSProperties;
const tanda = (n: number) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));
/** Rumus yang sama dengan EMAS (imms-hitung.ts), bukan salinan. */
export const hitungSimulasi = (s: SkorSimulasi) => hitungEm({ emFungsi: s.f, emRisiko: s.a, emPemeliharaan: s.m, emRiwayatAwal: null }, s.rusak);

const GESER = [
  { k: "f", nama: "Fungsi", min: 2, maks: 10, label: (n: number) => labelPilihan(FUNGSI_ALAT, n) },
  { k: "a", nama: "Risiko", min: 1, maks: 5, label: (n: number) => labelPilihan(RISIKO_FISIK, n) },
  { k: "m", nama: "Pemeliharaan", min: 1, maks: 5, label: (n: number) => labelPilihan(KEBUTUHAN_PEMELIHARAAN, n) },
  { k: "rusak", nama: "Rusak dalam 30 bulan", min: 0, maks: 8, label: (n: number) => `Skor riwayat ${tanda(faktorRiwayat(n).nilai)}` },
] as const;

/** Hitung nilai EM (5.0.0): pilih alat di panggung, geser skornya, batang dan jadwalnya ikut berubah. Hanya contoh, tidak menulis data. */
export function SimulasiEm({ children }: { children: React.ReactNode }) {
  const [skor, setSkor] = useState<SkorSimulasi[]>(() => SIMULASI_AWAL.map((s) => ({ ...s }))), [i, setI] = useState(2);
  const s = skor[i], h = hitungSimulasi(s), total = h.total ?? 0, masuk = total >= AMBANG_EM;
  const berubah = GESER.some(({ k }) => s[k] !== SIMULASI_AWAL[i][k]);
  return (
    <>
      <div className="et-teks">{children}
        <div className="ej-hasil" role="status" data-masuk={masuk ? "1" : undefined}><strong>{total}</strong>
          <p><b>{s.nama}: {masuk ? "masuk program" : "di luar program"}</b>{masuk ? `Inspeksi ${labelInterval(h.interval).toLowerCase()}. Pemeliharaan ${labelInterval(h.intervalPm).toLowerCase()}.` : `Nilainya di bawah ${AMBANG_EM}, jadi tidak dijadwalkan.`}</p></div>
        <p className="ej-rumus">Fungsi {h.f} + risiko {h.a} + pemeliharaan {h.m} + riwayat {tanda(h.h)} = {total}</p>
      </div>
      <div className="ej-hitung">
        <div className="et-podium et-giliran" role="group" aria-label="Pilih contoh alat">
          <hr aria-hidden="true" style={{ "--n": AMBANG_EM } as React.CSSProperties} /><small aria-hidden="true">Batas program {AMBANG_EM}</small>
          {skor.map((x, j) => { const n = hitungSimulasi(x).total ?? 0; return (
            <button key={x.nama} type="button" style={urut(j)} aria-pressed={j === i} aria-label={`${x.nama}, nilai EM ${n}`} onClick={() => setI(j)}>
              <GambarAlat n={x.gambar} /><i data-masuk={n >= AMBANG_EM ? "1" : undefined} style={{ "--n": n } as React.CSSProperties}>{n}</i><span>{x.nama}</span></button>); })}
        </div>
        <div className="ej-geser">
          {GESER.map(({ k, nama, min, maks, label }) => (
            <label key={k}><span><b>{nama}</b><em>{s[k]}{k === "rusak" ? " kali" : ""}</em></span>
              <input type="range" aria-label={nama} min={min} max={maks} step={1} value={s[k]} aria-valuetext={`${s[k]}. ${label(s[k])}`} onChange={(e) => { const n = Number(e.target.value); setSkor((l) => l.map((x, j) => (j === i ? { ...x, [k]: n } : x))); }} />
              <small>{label(s[k])}</small></label>
          ))}
          <p>Contoh hitungan, bukan data rumah sakit. <button type="button" disabled={!berubah} onClick={() => setSkor((l) => l.map((x, j) => (j === i ? { ...SIMULASI_AWAL[j] } : x)))}>Kembalikan contoh</button></p>
        </div>
      </div>
    </>
  );
}

/** Kalender setahun (5.0.0): tekan bulan untuk melihat isinya. Data contoh. */
export function KalenderContoh() {
  const [i, setI] = useState(6), k = KALENDER_CONTOH[i];
  return (
    <div className="ej-kalender">
      <div className="et-bulan et-giliran" role="group" aria-label="Pilih bulan">{KALENDER_CONTOH.map((b, j) => (
        <button key={b.bulan} type="button" data-s={b.s} style={urut(j)} aria-pressed={j === i} onClick={() => setI(j)}><b>{b.bulan.slice(0, 3)}</b><span>{b.status}</span></button>))}</div>
      <p role="status"><b>{k.bulan}: {k.alat}</b>{k.ket} <small>Contoh</small></p>
    </div>
  );
}
