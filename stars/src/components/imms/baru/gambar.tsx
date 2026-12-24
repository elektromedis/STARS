/** Gambar buatan sendiri untuk kartu fitur dan langkah lapor (SVG, tanpa berkas gambar). */
const Petak = ({ children }: { children: React.ReactNode }) => <svg viewBox="0 0 520 250" preserveAspectRatio="xMidYMin meet" aria-hidden="true">{children}</svg>;
const g = (v: string, asal?: string) => ({ "--g": v, ...(asal ? { transformOrigin: asal } : {}) }) as React.CSSProperties;

export const GAMBAR_PETAK = {
  inventaris: (
    <Petak>
      {([["Defibrilator", "IGD"], ["Ventilator", "ICU"], ["Infusion pump", "Rawat inap"]] as const).map(([a, b], i) => (
        <g key={a} data-g style={g(`translateY(${(i - 2) * 9}px)`)}>
          <rect x={70 - i * 18} y={10 + i * 54} width={380 + i * 36} height="150" rx="20" fill={["#9fdccf", "#c9efe6", "#fff"][i]} />
          <text x={98 - i * 18} y={44 + i * 54} fontSize="19" fontWeight="700" fill="#0f2422">{a}</text>
          <text x={422 + i * 18} y={44 + i * 54} textAnchor="end" fontSize="15" fill="#45605d">{b}</text>
        </g>
      ))}
      <path d="M62 190h260M62 212h180" stroke="#dfe9e7" strokeWidth="10" strokeLinecap="round" />
    </Petak>
  ),
  kalibrasi: (
    <Petak>
      <g fill="none" strokeWidth="40"><path d="M90 236a170 170 0 0 1 340 0" stroke="#fff" /><path d="M90 236a170 170 0 0 1 252-149" stroke="#0e9f8e" /><path d="M342 87a170 170 0 0 1 66 66" stroke="#f2b134" /></g>
      <path data-g style={g("rotate(-34deg)", "260px 236px")} d="M260 236 354 118" stroke="#0f2422" strokeWidth="10" strokeLinecap="round" /><circle cx="260" cy="236" r="20" fill="#0f2422" />
    </Petak>
  ),
  suku: (
    <Petak>
      {([["Baterai", 0.7], ["Sensor SpO₂", 0.18], ["Kabel EKG", 0.5]] as const).map(([a, v], i) => (
        <g key={a}>
          <text x="50" y={34 + i * 74} fontSize="18" fontWeight="600" fill="currentColor">{a}</text><rect x="50" y={46 + i * 74} width="420" height="24" rx="12" fill="#fff" />
          <rect data-g style={g("scaleX(1.12)", "50px 0")} x="50" y={46 + i * 74} width={420 * v} height="24" rx="12" fill={v < 0.3 ? "#e2452f" : "#1f56f0"} />
        </g>
      ))}
    </Petak>
  ),
  laporan: (
    <Petak>{[90, 120, 104, 150, 170, 196].map((h, i) => <rect key={h} data-g style={g(`scaleY(${1.04 + i * 0.02})`, "0 250px")} x={54 + i * 72} y={250 - h} width="52" height={h + 4} rx="10" fill={i === 5 ? "#7a5cff" : "#c9bcff"} />)}</Petak>
  ),
} as const;

export const GAMBAR_LANGKAH = [
  <svg key="scan" viewBox="0 0 240 200" aria-hidden="true"><rect x="70" y="8" width="100" height="184" rx="18" fill="#0f2422" /><rect x="77" y="16" width="86" height="168" rx="12" fill="#fff" />
    <g fill="#0f2422"><path d="M92 58h22v22H92zM126 58h22v22h-22zM92 92h22v22H92zM126 92h9v9h-9zM139 105h9v9h-9zM126 107h7v7h-7zM140 92h8v7h-8z" /><path fill="#fff" d="M98 64h10v10H98zM132 64h10v10h-10zM98 98h10v10H98z" /></g>
    <path className="eb-pindai" d="M84 46h72" stroke="#e2452f" strokeWidth="4" strokeLinecap="round" /></svg>,
  <svg key="cerita" viewBox="0 0 240 200" aria-hidden="true"><path d="M24 22h136a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14H60l-20 18V86H24a14 14 0 0 1-14-14V36a14 14 0 0 1 14-14z" fill="#1f56f0" /><path d="M28 46h118M28 63h76" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
    <rect x="104" y="112" width="124" height="78" rx="14" fill="#0f2422" /><circle cx="166" cy="152" r="21" fill="#5eead4" /><circle cx="166" cy="152" r="10" fill="#0f2422" /><path d="M118 126h16" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></svg>,
  <svg key="kirim" viewBox="0 0 240 200" aria-hidden="true"><rect x="22" y="86" width="150" height="98" rx="14" fill="#fff" /><path d="M40 112h88" stroke="#dfe9e7" strokeWidth="8" strokeLinecap="round" /><path d="M42 156c14-28 24-22 18 0s16 6 24-10 14 4 10 12 16 0 40-6" fill="none" stroke="#1f56f0" strokeWidth="4" strokeLinecap="round" />
    <g className="eb-pesawat"><path d="m126 62 98-46-38 92-20-34z" fill="#e2452f" /><path d="m166 74 58-58-38 92z" fill="#ff8a76" /></g></svg>,
];
