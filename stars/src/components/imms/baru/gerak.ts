import fotoCs1 from "./foto/monitor-cs1.webp";
import fotoLayar from "./foto/monitor-layar.webp";
import fotoRangka from "./foto/monitor-rangka.webp";
import fotoStikerKalibrasi from "./foto/stiker-kalibrasi.webp";
import fotoStikerQr from "./foto/stiker-qr.webp";
import { Model } from "./model-monitor";
import { BAGIAN, JENDELA_BABAK, KUNCI_GULIR, type Pose } from "./isi";

/**
 * Semua gerak Beranda versi 2.0.0 ke atas: panggung 3D, alat terurai saat digulir, kalimat menyala, angka menghitung, galeri, langkah lapor, bilah bagian.
 * Teks dan tautan sudah lengkap dari server; berkas ini hanya menggerakkan. Bila skrip gagal atau gerak dikurangi, isi tetap terbaca.
 * Mengembalikan fungsi pelepas (dipanggil saat pindah halaman).
 */
const jepit = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const halus = (t: number) => t * t * (3 - 2 * t);
const campur = (a: number, b: number, t: number) => a + (b - a) * t;
type Lengkap = Required<Pose>;
const KOSONG: Lengkap = { yaw: 0, pitch: 0, z: 1, urai: 0, fx: 0, fy: 0, fz: 0, dx: 0, dy: 0, tembus: 0, buka: 0, kawan: 0 };
const NAMA = Object.keys(KOSONG) as (keyof Lengkap)[];
const AWAL: Pose = { yaw: -0.5, pitch: 0.2, z: 0.65, fy: 84, kawan: 1 };
const LAMA_SOROTAN = 5200, BATAS_HP = 834;

type Panggung = { k: HTMLCanvasElement; tampak: boolean; kotor: boolean; akhir: number; ukur: () => void; gambar: (now: number) => void };

export function pasangGerak(akar: HTMLElement, { mati = false }: { mati?: boolean } = {}): () => void {
  const layar = akar.closest<HTMLElement>(".imms-gulir"), imms = akar.closest<HTMLElement>(".imms");
  if (!layar || !imms) return () => {};
  const $ = <T extends Element = HTMLElement>(s: string, a: ParentNode = akar) => a.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, a: ParentNode = akar) => [...a.querySelectorAll<T>(s)];
  const putus = new AbortController(), opsi = { signal: putus.signal }, pasif = { signal: putus.signal, passive: true };
  const pengamat: { disconnect: () => void }[] = [];
  const mq = matchMedia("(prefers-reduced-motion: reduce)"), html = document.documentElement;
  const diam = () => mati || mq.matches || html.classList.contains("a11y-diam");
  const tinggi = () => layar.clientHeight, lebar = () => layar.clientWidth, hp = () => lebar() < BATAS_HP;
  const atas = (el: Element) => el.getBoundingClientRect().top - layar.getBoundingClientRect().top;

  /* ---------- satu putaran untuk semua; tidur saat tidak ada yang bergerak ---------- */
  let raf = 0, lepas = false;
  const pekerjaan = new Set<(now: number) => boolean>(), panggung: Panggung[] = [];
  const bangun = () => { if (!raf && !lepas && !document.hidden) raf = requestAnimationFrame(putaran); };
  function putaran(now: number) {
    raf = 0; let lagi = false;
    for (const f of [...pekerjaan]) if (f(now)) lagi = true;
    for (const p of panggung) if (p.tampak) {
      const jalan = !diam() && akar.dataset.jeda !== "1"; // tombol jeda di hero (4.0.0)
      if (p.kotor || (jalan && now - p.akhir > 31)) p.gambar(now); // gelombang layar dibatasi 30 bingkai per detik
      if (jalan) lagi = true;
    }
    if (lagi) bangun();
  }
  document.addEventListener("visibilitychange", bangun, opsi);

  function buatPanggung(pilih: string, pose: (now: number, w: number, h: number) => Lengkap): Panggung | null {
    const k = $<HTMLCanvasElement>(pilih), c = k?.getContext("2d");
    if (!k || !c) return null;
    const p: Panggung = {
      k, tampak: false, kotor: true, akhir: 0,
      ukur() { const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(k.clientWidth * d), h = Math.round(k.clientHeight * d); if (w && h && (k.width !== w || k.height !== h)) { k.width = w; k.height = h; } p.kotor = true; },
      gambar(now) { if (!k.width) return; Model.gambar(c, k.width, k.height, pose(now, k.clientWidth, k.clientHeight), diam() ? 1.7 : now / 1000); p.kotor = false; p.akhir = now; },
    };
    const lihat = new IntersectionObserver(([e]) => { p.tampak = e.isIntersecting; p.kotor = true; bangun(); }, { root: layar, rootMargin: "80px" }); lihat.observe(k);
    const besar = new ResizeObserver(() => { p.ukur(); bangun(); }); besar.observe(k);
    pengamat.push(lihat, besar); panggung.push(p); return p;
  }

  // Foto muka monitor dimuat sekali, lalu semua panggung digambar ulang. Bila gagal, alat tetap tampil polos.
  for (const [nama, f] of [["rangka", fotoRangka], ["layar", fotoLayar], ["cs1", fotoCs1], ["stikerQr", fotoStikerQr], ["stikerKalibrasi", fotoStikerKalibrasi]] as const) {
    const g = new Image();
    g.onload = () => { Model.foto({ [nama]: g }); if (lepas) return; panggung.forEach((p) => { p.kotor = true; }); bangun(); };
    g.src = f.src;
  }

  /* ---------- hero: bergoyang pelan, ikut penunjuk ---------- */
  const arah = { x: 0, y: 0, tx: 0, ty: 0 };
  let lamaHero = 0, laluHero = 0; // waktu hero berjalan sendiri supaya tidak melompat setelah dijeda
  buatPanggung(".eb-k-hero", (now) => {
    lamaHero += jepit(now - laluHero, 0, 60); laluHero = now;
    const t = diam() ? 0 : lamaHero / 1000, turun = diam() ? 0 : jepit(layar.scrollTop / tinggi());
    arah.x += (arah.tx - arah.x) * 0.08; arah.y += (arah.ty - arah.y) * 0.08;
    return { ...KOSONG, yaw: 0.46 + Math.sin(t * 0.5) * 0.09 + arah.x * 0.3 - turun * 0.5, pitch: 0.17 + Math.sin(t * 0.37) * 0.025 + arah.y * 0.14, z: 0.66, fy: 84, kawan: 1 };
  });
  const bJeda = $<HTMLButtonElement>(".et-jeda");
  bJeda?.addEventListener("click", () => { const j = akar.dataset.jeda !== "1"; akar.dataset.jeda = j ? "1" : "0"; bJeda.setAttribute("aria-label", j ? "Putar gerak gambar" : "Jeda gerak gambar"); bangun(); }, opsi);
  if (matchMedia("(hover:hover)").matches) $(".eb-hero")?.addEventListener("pointermove", (e) => { const m = e as PointerEvent; arah.tx = m.clientX / innerWidth - 0.5; arah.ty = m.clientY / innerHeight - 0.5; const p = $(".eb-kata"); if (p && imms.dataset.versi === "3.0.0") { const r = p.getBoundingClientRect(); p.style.setProperty("--mx", `${m.clientX - r.left}px`); p.style.setProperty("--my", `${m.clientY - r.top}px`); } }, pasif); // kilau kaca ikut penunjuk

  /* ---------- lihat dekat ---------- */
  const dekat = $(".eb-dekat"), pilihan = $$(".eb-pilihan li");
  const poseMilik = (i: number): Lengkap => {
    const p = { ...KOSONG, ...(i < 0 ? AWAL : BAGIAN[i].p) };
    if (!hp()) { p.dx = p.urai ? 0.17 : 0.14; if (p.urai) p.z *= 0.76; } else { p.z *= i < 0 ? 1 : 0.92; p.dy = 0.02; }
    return p;
  };
  let terpilih = -1, dari = poseMilik(-1), kini = { ...dari }, mulai = 0;
  // data-putar (5.0.0): alat bisa diputar dengan menyeret. Sudut dibatasi karena model digambar dari depan.
  const seret = { x: 0, y: 0, aktif: false, px: 0, py: 0 }, kDekat = $<HTMLCanvasElement>(".eb-k-dekat[data-putar]");
  const pDekat = buatPanggung(".eb-k-dekat", () => (seret.x || seret.y ? { ...kini, yaw: jepit(kini.yaw + seret.x, -1, 1), pitch: jepit(kini.pitch + seret.y, -0.1, 0.55) } : kini));
  kDekat?.addEventListener("pointerdown", (e) => { seret.aktif = true; seret.px = e.clientX; seret.py = e.clientY; kDekat.setPointerCapture(e.pointerId); kDekat.dataset.seret = "1"; }, opsi);
  kDekat?.addEventListener("pointermove", (e) => {
    if (!seret.aktif || !pDekat) return;
    seret.x = jepit(kini.yaw + seret.x + (e.clientX - seret.px) * 0.007, -1, 1) - kini.yaw; seret.y = jepit(kini.pitch + seret.y + (e.clientY - seret.py) * 0.004, -0.1, 0.55) - kini.pitch;
    seret.px = e.clientX; seret.py = e.clientY; pDekat.kotor = true; bangun();
  }, opsi);
  for (const n of ["pointerup", "pointercancel"]) kDekat?.addEventListener(n, () => { seret.aktif = false; delete kDekat.dataset.seret; }, opsi);
  pekerjaan.add((now) => {
    if (!mulai) return false;
    const t = diam() ? 1 : jepit((now - mulai) / 950), e = 1 - (1 - t) ** 3, tuju = poseMilik(terpilih);
    for (const k of NAMA) kini[k] = campur(dari[k], tuju[k], e);
    if (pDekat) pDekat.kotor = true;
    if (t >= 1) { mulai = 0; return false; }
    return true;
  });
  const bNaik = $<HTMLButtonElement>(".eb-naik"), bTurun = $<HTMLButtonElement>(".eb-turun"), bTutup = $<HTMLButtonElement>(".eb-tutup");
  function pilih(i: number, fokus = false) {
    if (!dekat || !bNaik || !bTurun || !bTutup) return;
    kini.yaw += seret.x; kini.pitch += seret.y; seret.x = seret.y = 0; // lanjut dari posisi yang diseret
    terpilih = i; dari = { ...kini }; mulai = performance.now();
    dekat.classList.toggle("terpilih", i >= 0); pilihan.forEach((l, j) => l.classList.toggle("pilih", j === i));
    bTutup.hidden = i < 0; bNaik.disabled = i <= 0; bTurun.disabled = i >= BAGIAN.length - 1;
    // HP: bagian ini ditempatkan tepat di bawah bilah atas, supaya keterangannya tidak tertutup menu bawah.
    if (i >= 0 && hp()) layar!.scrollTo({ top: layar!.scrollTop + atas(dekat) - 60, behavior: diam() ? "auto" : "smooth" });
    if (fokus) (i < 0 ? $(".eb-pilihan button") : bTutup)?.focus({ preventScroll: true });
    bangun();
  }
  pilihan.forEach((l, i) => $("button", l)?.addEventListener("click", () => pilih(i, true), opsi));
  bNaik?.addEventListener("click", () => pilih(Math.max(0, terpilih - 1)), opsi);
  bTurun?.addEventListener("click", () => pilih(Math.min(BAGIAN.length - 1, terpilih + 1)), opsi);
  bTutup?.addEventListener("click", () => pilih(-1, true), opsi);

  /* ---------- adegan dipaku: alat terurai mengikuti gulir ---------- */
  const paku = $(".eb-paku"), babak = $$(".eb-babak > div");
  const poseGulir = (p: number): Lengkap => {
    let i = 1; while (i < KUNCI_GULIR.length - 1 && KUNCI_GULIR[i][0] < p) i++;
    const [a, A] = KUNCI_GULIR[i - 1], [b, B] = KUNCI_GULIR[i], t = halus(jepit((p - a) / (b - a))), o = { ...KOSONG };
    for (const k of NAMA) o[k] = campur(A[k] ?? KOSONG[k], B[k] ?? KOSONG[k], t);
    return o;
  };
  let maju = 0, tujuan = 0;
  const pIsi = buatPanggung(".eb-k-isi", (_n, w) => {
    const o = poseGulir(diam() ? 0.42 : maju);
    if (diam()) return o;
    if (w >= BATAS_HP) { o.dx = 0.17 + o.urai * 0.03 - o.tembus * 0.02; o.z *= 0.82 - o.urai * 0.16; } else { o.z *= 0.96 - o.urai * 0.15; o.dx = o.urai * 0.012 - o.tembus * 0.04; }
    return o;
  });
  const teksBabak = () => babak.forEach((d, i) => {
    const [a, b] = JENDELA_BABAK[i], o = Math.min(jepit((maju - a) / 0.05), jepit((b - maju) / 0.05));
    d.style.opacity = String(o); d.style.transform = `translateY(${(1 - o) * (maju < a + 0.05 ? 26 : -26)}px)`; d.style.visibility = o ? "visible" : "hidden";
  });
  pekerjaan.add(() => {
    if (diam()) return false;
    const s = tujuan - maju;
    if (Math.abs(s) < 0.0005) { if (s) { maju = tujuan; if (pIsi) pIsi.kotor = true; teksBabak(); } return false; }
    maju += s * 0.16; if (pIsi) pIsi.kotor = true; teksBabak(); return true;
  });
  const ukurPaku = () => { if (!paku) return; const r = paku.getBoundingClientRect(); tujuan = jepit(-atas(paku) / Math.max(1, r.height - tinggi())); };

  /* ---------- kalimat menyala dan angka ---------- */
  const nyala = $(".eb-nyala-teks"), kata = nyala ? $$("span", nyala) : [];
  const asli = new Map<HTMLElement, string>();
  const hitung = (el: HTMLElement) => {
    const teks = el.textContent ?? "", t0 = performance.now(); asli.set(el, teks);
    const f = (now: number) => { const t = jepit((now - t0) / 1300), e = 1 - (1 - t) ** 3; el.textContent = t < 1 ? teks.replace(/\d+/g, (d) => String(Math.round(+d * e))) : teks; if (t < 1) return true; pekerjaan.delete(f); return false; };
    pekerjaan.add(f); bangun();
  };
  const lihatAngka = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; lihatAngka.unobserve(e.target); if (!diam() && /\d/.test(e.target.textContent ?? "")) hitung(e.target as HTMLElement); }), { root: layar, threshold: 0.6 });
  $$("[data-hitung]").forEach((d) => lihatAngka.observe(d)); pengamat.push(lihatAngka);

  /* ---------- penggeser datar ---------- */
  function penggeser(rel: HTMLElement, saatGanti: (i: number) => void) {
    const kartu = $$(":scope > article", rel); let aktif = -1;
    const tengah = (k: HTMLElement) => k.offsetLeft - rel.offsetLeft + k.offsetWidth / 2;
    const cek = () => {
      const t = rel.scrollLeft + rel.clientWidth / 2; let m = 0;
      kartu.forEach((k, i) => { if (Math.abs(tengah(k) - t) < Math.abs(tengah(kartu[m]) - t)) m = i; });
      if (m !== aktif) { aktif = m; kartu.forEach((k, i) => k.classList.toggle("aktif", i === m)); saatGanti(m); }
    };
    const ke = (i: number) => rel.scrollTo({ left: tengah(kartu[jepit(i, 0, kartu.length - 1)]) - rel.clientWidth / 2, behavior: diam() ? "auto" : "smooth" });
    rel.addEventListener("scroll", cek, pasif);
    rel.addEventListener("keydown", (e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); ke(aktif + d); } }, opsi);
    return { cek, ke, n: kartu.length, kini: () => aktif };
  }

  // galeri sorotan: berjalan sendiri, berhenti begitu disentuh
  const rel = $(".eb-rel-sorotan"), titik = $$<HTMLButtonElement>(".eb-titik button"), bPutar = $<HTMLButtonElement>(".eb-putar");
  let main = !diam(), sudah = 0, lalu = 0, tampakRel = false;
  const galeri = rel && penggeser(rel, (i) => { sudah = 0; titik.forEach((b, j) => { if (j === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); b.style.setProperty("--maju", "0"); }); });
  const tombolPutar = () => {
    if (!bPutar || !galeri) return;
    const k = main ? "jeda" : sudah >= LAMA_SOROTAN && galeri.kini() === galeri.n - 1 ? "ulang" : "main";
    bPutar.dataset.keadaan = k; bPutar.setAttribute("aria-label", { jeda: "Jeda galeri", ulang: "Ulangi galeri", main: "Putar galeri" }[k]);
  };
  const jeda = () => { main = false; tombolPutar(); };
  if (rel && galeri && bPutar) {
    bPutar.addEventListener("click", () => { if (!main && sudah >= LAMA_SOROTAN) { sudah = 0; galeri.ke(0); } main = !main; lalu = 0; tombolPutar(); bangun(); }, opsi);
    titik.forEach((b, i) => b.addEventListener("click", () => { main = false; galeri.ke(i); tombolPutar(); }, opsi));
    rel.addEventListener("pointerdown", jeda, opsi);
    rel.addEventListener("wheel", (e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) jeda(); }, pasif);
    const lihat = new IntersectionObserver(([e]) => { tampakRel = e.isIntersecting; lalu = 0; bangun(); }, { root: layar, threshold: 0.5 }); lihat.observe(rel); pengamat.push(lihat);
    pekerjaan.add((now) => {
      if (!main || !tampakRel || galeri.kini() < 0) return false;
      if (lalu) sudah += Math.min(now - lalu, 100);
      lalu = now;
      titik[galeri.kini()]?.style.setProperty("--maju", String(jepit(sudah / LAMA_SOROTAN)));
      if (sudah >= LAMA_SOROTAN) { if (galeri.kini() < galeri.n - 1) { galeri.ke(galeri.kini() + 1); sudah = 0; } else { jeda(); return false; } }
      return true;
    });
  }

  // langkah lapor: tombol bersegmen dan isi yang digeser
  const relL = $(".eb-langkah"), seg = $(".eb-segmen"), tab = $$<HTMLButtonElement>(".eb-segmen button"), pelat = $(".eb-segmen i");
  const geserSeg = (i: number) => {
    tab.forEach((b, j) => { b.setAttribute("aria-selected", String(j === i)); b.tabIndex = j === i ? 0 : -1; });
    if (pelat && tab[i]) { pelat.style.width = `${tab[i].offsetWidth}px`; pelat.style.transform = `translateX(${tab[i].offsetLeft}px)`; }
  };
  const langkah = relL && penggeser(relL, geserSeg);
  if (langkah && seg) {
    tab.forEach((b, i) => b.addEventListener("click", () => langkah.ke(i), opsi));
    seg.addEventListener("keydown", (e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { const i = jepit(langkah.kini() + d, 0, tab.length - 1); langkah.ke(i); tab[i].focus(); } }, opsi);
  }

  /* ---------- bilah bagian (menggantikan menu atas saat digulir) ---------- */
  const lokal = $(".eb-lokal"), nav = $(".eb-lokal nav"), bLokal = $(".eb-panah"), garis = $(".eb-garis");
  const tautan = $$<HTMLAnchorElement>(".eb-lokal nav a"), bagian = tautan.map((a) => $(a.hash));
  const navLokal = (b: boolean) => { nav?.classList.toggle("buka", b); bLokal?.setAttribute("aria-expanded", String(b)); };
  bLokal?.addEventListener("click", () => navLokal(!nav?.classList.contains("buka")), opsi);
  // Daftar bagian di HP menutup saat menekan di luarnya.
  document.addEventListener("pointerdown", (e) => { if (lokal && !lokal.contains(e.target as Node)) navLokal(false); }, opsi);
  let bagianKini = -2;
  const garisKe = (b: number) => { if (!garis) return; const a = tautan[b]; garis.style.opacity = a ? "1" : "0"; if (a) garis.style.transform = `translateX(${a.offsetLeft + 12}px) scaleX(${Math.max(1, a.offsetWidth - 24)})`; };
  function gulir() {
    const T = tinggi(), geser = layar!.scrollTop > T * 0.75;
    imms!.dataset.geser = geser ? "1" : "0"; if (lokal) lokal.inert = !geser; if (!geser) navLokal(false);
    // Dipilih menurut letak di layar, bukan urutan tautan: "Angka" bisa berada di atas atau di bawah.
    let b = -1, dekat = -Infinity; bagian.forEach((s, i) => { if (!s) return; const y = atas(s); if (y < T * 0.4 && y > dekat) { b = i; dekat = y; } });
    if (b !== bagianKini) { bagianKini = b; tautan.forEach((a, i) => { if (i === b) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }); garisKe(b); }
    if (!diam()) {
      ukurPaku();
      if (nyala) { const p = jepit((T * 0.82 - atas(nyala)) / (nyala.clientHeight + T * 0.3)); kata.forEach((k, i) => { k.style.opacity = p * kata.length > i ? "1" : ".22"; }); }
    }
    bangun();
  }
  layar.addEventListener("scroll", gulir, pasif);
  // Tautan bagian digulir di dalam area EMAS sendiri (bukan jendela browser).
  akar.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#eb-"]'); if (!a) return;
    const t = $(a.hash); if (!t) return;
    e.preventDefault(); navLokal(false);
    layar.scrollTo({ top: a.hash === "#eb-atas" ? 0 : layar.scrollTop + atas(t) - 52, behavior: diam() ? "auto" : "smooth" });
  }, opsi);
  document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; navLokal(false); if (terpilih >= 0 && dekat?.contains(document.activeElement)) pilih(-1, true); }, opsi);

  /* ---------- mulai, dan ukur ulang saat layar atau pilihan gerak berubah ---------- */
  function segarkan() {
    const d = diam(); akar.dataset.diam = d ? "1" : "0"; akar.classList.toggle("eb-hidup", !d);
    main = main && !d; tombolPutar(); panggung.forEach((p) => p.ukur());
    if (d) { kata.forEach((k) => { k.style.opacity = "1"; }); babak.forEach((b) => { b.style.opacity = "1"; b.style.transform = "none"; b.style.visibility = "visible"; }); asli.forEach((v, el) => { el.textContent = v; }); }
    galeri?.cek(); langkah?.cek(); geserSeg(Math.max(0, langkah ? langkah.kini() : 0)); garisKe(bagianKini);
    if (terpilih < 0 || d) kini = poseMilik(terpilih);
    if (!d) { ukurPaku(); maju = tujuan; teksBabak(); }
    gulir();
  }
  let tUkur = 0; const nanti = () => { clearTimeout(tUkur); tUkur = window.setTimeout(segarkan, 120); };
  const besar = new ResizeObserver(nanti); besar.observe(layar); pengamat.push(besar);
  mq.addEventListener("change", segarkan, opsi);
  const kelas = new MutationObserver(segarkan); kelas.observe(html, { attributes: true, attributeFilter: ["class"] }); pengamat.push(kelas);
  pilih(-1); segarkan(); document.fonts?.ready.then(() => { if (!lepas) segarkan(); });

  return () => {
    lepas = true; putus.abort(); pengamat.forEach((p) => p.disconnect()); cancelAnimationFrame(raf); clearTimeout(tUkur);
    asli.forEach((v, el) => { el.textContent = v; }); delete imms.dataset.geser;
  };
}
