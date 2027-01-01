import { angkaRumus, RUMUS_INDIKATOR, type BahanRumus, type Hitungan, type Nilai } from "@/lib/rumus-indikator";

/** Satu baris hitungan. Warna a dan b sama di rumus, contoh, dan angka periode ini, jadi asal angkanya bisa diikuti. */
function Baris({ h, n }: { h: Hitungan; n?: Nilai }) {
  return (
    <p className="rumus-baris" data-angka={n ? "1" : undefined}>
      <mark data-bagian="a">{n?.a ?? h.a}</mark> <span>{h.tanda}</span> <mark data-bagian="b">{n?.b ?? h.b}</mark>
      {h.persen && <> <span>× 100%</span></>}{n && <> <span>=</span> <strong>{n.hasil}</strong></>}
    </p>
  );
}

/** Rumus lima indikator. `k` diisi bila angka periode ini boleh ditampilkan; tanpa itu hanya rumus dan contoh. */
export function RumusIndikator({ k, label }: { k?: BahanRumus; label?: string }) {
  const kini = k && angkaRumus(k);
  return (
    <div className="rumus">
      <p className="rumus-kunci">Warna yang sama menunjukkan angka yang sama.</p>
      <div className="rumus-kisi">
        {RUMUS_INDIKATOR.map((r) => (
          <article key={r.kunci} className="rumus-kartu" aria-label={`Rumus ${r.judul}`}>
            <h3>{r.judul}</h3>
            <p>{r.arti}</p>
            {r.rumus.map((h, i) => (
              <div key={i} className="rumus-hitung">
                <h4>{h.nama ?? "Rumus"}</h4>
                <Baris h={h} />
                {i === 0 && <h4>Contoh</h4>}
                {i === 0 && <p>{r.contoh.cerita}</p>}
                <Baris h={h} n={r.contoh.nilai[i]} />
                {kini && r.kunci !== "downtime" && <><h4>{label ?? "Periode ini"}</h4>{kini[r.kunci].nilai[i] ? <Baris h={h} n={kini[r.kunci].nilai[i]!} /> : <p>Belum ada data.</p>}</>}
              </div>
            ))}
            {kini?.[r.kunci].kalimat && <p className="rumus-kini">{r.kunci === "downtime" && <b>{label ?? "Periode ini"}: </b>}{kini[r.kunci].kalimat}</p>}
            <ul>{r.aturan.map((t) => <li key={t}>{t}</li>)}</ul>
            <details><summary>Sumber rumus</summary><ul>{r.sumber.map((t) => <li key={t}>{t}</li>)}</ul></details>
          </article>
        ))}
      </div>
      <p className="rumus-kunci">Permenkes 65/2016 mengatur pemeliharaan berkala, perbaikan, dan pelaporan, tetapi tidak memuat rumus kelima angka ini.</p>
    </div>
  );
}

/** Versi lipat untuk Beranda. */
export const RumusLipat = ({ k, label }: { k?: BahanRumus; label?: string }) => (
  <details className="rumus-lipat"><summary>Cara menghitung angka ini</summary><RumusIndikator k={k} label={label} /></details>
);
