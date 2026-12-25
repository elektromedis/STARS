"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Jawaban } from "@/lib/allies";

/** Suara bawaan browser (Web Speech API), tanpa token AI. Di sebagian browser rekaman dikirim ke server pembuat browser. */
type Hasil = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Pengenal = { lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: Hasil) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; start(): void; stop(): void; abort(): void };
const kelas = () => { const w = window as unknown as Record<string, (new () => Pengenal) | undefined>; return w.SpeechRecognition ?? w.webkitSpeechRecognition; };
const KUNCI = "allies-suara";
const PERINGATAN = "Suara Anda bisa dikirim ke server pembuat browser. Jangan sebut data pasien.";
const GALAT: Record<string, string> = { "not-allowed": "Izin mikrofon ditolak browser.", "service-not-allowed": "Browser ini memblokir pengenal suara.", "no-speech": "Tidak ada suara terdengar. Coba lagi.", "audio-capture": "Mikrofon tidak ditemukan.", network: "Pengenal suara tidak terhubung." };

export function useSuara({ padaTeks, padaSelesai }: { padaTeks: (t: string) => void; padaSelesai: (t: string) => void }) {
  const [ada, setAda] = useState(false), [dengar, setDengar] = useState(false), [catatan, setCatatan] = useState(""), [perluSetuju, setPerluSetuju] = useState(false);
  const aktif = useRef<Pengenal | null>(null), selesai = useRef(padaSelesai);
  selesai.current = padaSelesai;
  useEffect(() => { setAda(Boolean(kelas()) && window.isSecureContext); return () => aktif.current?.abort(); }, []);

  const berhenti = useCallback(() => { const p = aktif.current; aktif.current = null; p?.abort(); setDengar(false); setCatatan(""); setPerluSetuju(false); }, []);
  const mulai = () => {
    const K = kelas();
    if (!K) return;
    diamkan();
    const p = new K(); let teks = "", gagal = "";
    p.lang = "id-ID"; p.interimResults = true; p.continuous = false;
    p.onresult = (e) => { teks = Array.from(e.results, (r) => r[0].transcript).join(" ").trim().slice(0, 500); padaTeks(teks); };
    p.onerror = (e) => { gagal = GALAT[e.error] ?? "Pengenal suara gagal."; };
    p.onend = () => { if (aktif.current !== p) return; aktif.current = null; setDengar(false); setCatatan(gagal); if (!gagal && teks) selesai.current(teks); };
    aktif.current = p; setPerluSetuju(false); setCatatan(PERINGATAN); setDengar(true);
    try { p.start(); } catch { aktif.current = null; setDengar(false); setCatatan("Pengenal suara gagal."); }
  };
  /** Tekan pertama menampilkan peringatan dulu; mikrofon baru menyala setelah pengguna menekan "Mulai bicara". */
  const tekan = () => {
    if (dengar) return void aktif.current?.stop();
    let pernah = false; try { pernah = localStorage.getItem(KUNCI) === "1"; } catch { /* diblokir */ }
    if (pernah) mulai(); else { setCatatan(PERINGATAN); setPerluSetuju(true); }
  };
  const setujuMulai = () => { try { localStorage.setItem(KUNCI, "1"); } catch { /* diblokir */ } mulai(); };
  return { ada, dengar, catatan, perluSetuju, tekan, setujuMulai, berhenti };
}

/** Jawaban yang dibacakan: kalimat utama saja, daftar dibatasi tiga butir. */
export function teksLisan(j: Jawaban): string {
  return j.blok.flatMap((b) => (b.jenis === "teks" ? [b.isi] : b.jenis === "daftar" ? b.butir.slice(0, 3).map((x) => x.teks) : [])).join(". ").replace(/\*\*/g, "").replace(/\s*·\s*/g, ", ").slice(0, 400);
}
export function bacakan(t: string) {
  if (!t || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(t); u.lang = "id-ID";
  const s = speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("id")); if (s) u.voice = s;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
export function diamkan() { if (typeof window !== "undefined" && "speechSynthesis" in window) speechSynthesis.cancel(); }
