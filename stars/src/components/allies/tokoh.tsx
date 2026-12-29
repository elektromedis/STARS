import { useId } from "react";
import "./tokoh.css";

export type Suasana = "diam" | "kerja" | "senang" | "bingung";
const ORBIT = "M4,50 a46,17 0 1,0 92,0 a46,17 0 1,0 -92,0";
const CINCIN = "M7,64 a43,12 0 1,0 86,0 a43,12 0 1,0 -86,0";

/**
 * Tokoh ALLIES, gambar buatan sendiri: inti atom logo EMAS yang punya wajah.
 * menyatu = duduk di dalam logo (tiga orbit, tanpa tangan dan kaki); selain itu ia lepas dari logo dan membawa satu cincin orbit.
 */
export function TokohAllies({ ukuran = 40, suasana = "diam", menyatu = false }: { ukuran?: number; suasana?: Suasana; menyatu?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const garis = `url(#g${id})`, badan = `url(#b${id})`;
  return (
    <svg viewBox="0 0 100 100" className="tk" data-suasana={suasana} data-menyatu={menyatu || undefined} style={{ width: ukuran, height: ukuran }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22d3ee" /><stop offset=".5" stopColor="#3b82f6" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient>
        <radialGradient id={`b${id}`} cx=".36" cy=".26" r=".86"><stop offset="0" stopColor="#d6fff5" /><stop offset=".42" stopColor="#4fe0ca" /><stop offset="1" stopColor="#0c8f97" /></radialGradient>
      </defs>
      {menyatu ? [90, 30, 150].map((s, k) => (
        <g key={s} transform={`rotate(${s} 50 50)`}>
          <path d={ORBIT} fill="none" stroke={garis} strokeWidth="4.5" />
          <circle r="5.5" className="tk-elektron" fill="#2dd4bf" stroke="#fff" strokeWidth="1.5" style={{ offsetPath: `path("${ORBIT}")`, animationDuration: `${6 + k * 2}s`, animationDelay: `${-k * 1.7}s` }} />
        </g>
      )) : <path d="M7,64 a43,12 0 0,1 86,0" transform="rotate(-10 50 64)" fill="none" stroke={garis} strokeWidth="4.5" strokeLinecap="round" opacity=".55" />}
      <g className="tk-badan">
        {!menyatu && <>
          <path d="M50,20 q1,-7 6,-10" fill="none" stroke="#0c8f97" strokeWidth="3" strokeLinecap="round" />
          <circle cx="57" cy="9" r="5" className="tk-antena" fill="#8b5cf6" stroke="#fff" strokeWidth="1.5" />
          <ellipse cx="39" cy="87" rx="8" ry="5" fill="#0b7480" /><ellipse cx="61" cy="87" rx="8" ry="5" fill="#0b7480" />
        </>}
        <g transform={`translate(50 ${menyatu ? 50 : 52}) scale(1.14 1.12) translate(-50 -50)`}>
          <circle cx="50" cy="50" r="29" fill={badan} stroke="#0c8f97" strokeWidth="1.2" />
          <ellipse cx="39" cy="33" rx="9" ry="4.5" transform="rotate(-32 39 33)" fill="#fff" opacity=".6" />
          <path d="M48,28 h4 v3 h3 v4 h-3 v3 h-4 v-3 h-3 v-4 h3 z" fill="#fff" />
          <ellipse cx="29.5" cy="57" rx="4.6" ry="3" fill="#ff8fa6" opacity=".8" /><ellipse cx="70.5" cy="57" rx="4.6" ry="3" fill="#ff8fa6" opacity=".8" />
          {suasana === "senang"
            ? <path d="M33,51 q6,-8 12,0 M55,51 q6,-8 12,0" fill="none" stroke="#06323a" strokeWidth="3.4" strokeLinecap="round" />
            : <g className="tk-mata"><g className="tk-lirik">
              <ellipse cx="39" cy="48.5" rx="6.2" ry="7.2" fill="#06323a" /><ellipse cx="61" cy="48.5" rx="6.2" ry={suasana === "bingung" ? 5 : 7.2} fill="#06323a" />
              <circle cx="41.2" cy="45.6" r="2.3" fill="#fff" /><circle cx="63.2" cy="45.6" r="2.3" fill="#fff" /><circle cx="37.2" cy="51.6" r="1.1" fill="#fff" /><circle cx="59.2" cy="51.6" r="1.1" fill="#fff" />
            </g></g>}
          {suasana === "bingung" ? <path d="M46,62 q2,-3 4,0 t4,0" fill="none" stroke="#06323a" strokeWidth="2.6" strokeLinecap="round" />
            : suasana === "senang" ? <path d="M43,57 h14 a7,8 0 0,1 -14,0 z" fill="#06323a" />
            : <path d="M45,58.5 q5,5 10,0" fill="none" stroke="#06323a" strokeWidth="2.6" strokeLinecap="round" />}
        </g>
        {!menyatu && <><circle cx="15" cy="58" r="6.5" className="tk-tangan" fill="#4fe0ca" stroke="#0c8f97" strokeWidth="1.2" /><circle cx="85" cy="58" r="6.5" className="tk-tangan tk-kanan" fill="#4fe0ca" stroke="#0c8f97" strokeWidth="1.2" /></>}
      </g>
      {!menyatu && <g transform="rotate(-10 50 64)">
        <path d="M7,64 a43,12 0 0,0 86,0" fill="none" stroke={garis} strokeWidth="4.5" strokeLinecap="round" />
        <circle r="5" className="tk-elektron tk-cincin" fill="#fff" stroke="#3b82f6" strokeWidth="2" style={{ offsetPath: `path("${CINCIN}")` }} />
      </g>}
    </svg>
  );
}
