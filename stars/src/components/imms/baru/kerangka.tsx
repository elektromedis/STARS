"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { ClipboardList, Info, ScanBarcode } from "lucide-react";
import { KakiHakCipta } from "../kaki-hakcipta";
import { keluarImms as keluar } from "@/app/imms/actions";
import { terapkanMenu, versiEtalase, type VersiTampilan } from "@/lib/emas-cms";
import { AksiEmas } from "../aksi-emas";
import { BilahHalamanPublik } from "../bilah-publik";
import { DockEmas } from "../dock";
import { KisahGulir } from "../kisah-gulir";
import { judulHalaman, MENU, MENU_PUBLIK, type CmsKerangka } from "../shell";
import { MenuAtas } from "./menu-atas";
import { MenuEtalase, TabSaudara } from "./menu-etalase";
import { MenuKonteks } from "./menu-konteks";

type Isi = { kuesioner?: boolean; nama?: string; peran?: string; tingkat?: number; menunggu?: number; publik?: boolean; cms?: CmsKerangka; versi: VersiTampilan; children: React.ReactNode };

/** Kerangka versi 2.0.0 ke atas: menu atas menggantikan panel kiri. Setelah masuk akun, bilah menu kaca ada di semua versi (bilah.tsx); dock pengunjung hanya di 3.0.0 (kaca cair); menu besar bergambar dan tab halaman di 4.0.0 dan 5.0.0 (etalase). */
export function KerangkaBaru({ kuesioner = false, nama = "Pengunjung", peran = "Tanpa akun", tingkat = -1, menunggu = 0, publik = false, cms, versi, children }: Isi) {
  const path = usePathname() ?? "/imms", kaca = versi === "3.0.0", etalase = versiEtalase(versi), beranda = path === "/imms";
  const grup = useMemo(() => terapkanMenu(publik ? MENU_PUBLIK : MENU, cms?.menu, cms?.grup)
    .map((g) => ({ ...g, item: g.item.filter((i) => (i.min ?? 0) <= Math.max(tingkat, 0) && !cms?.mati?.includes(i.href)) })).filter((g) => g.item.length)
    // Kuesioner penelitian (modul /imms/kuesioner) untuk Direktur, Top Manajemen, Pimpinan, Kepala Instalasi, Kepala Ruangan, Elektromedis, Super Admin.
    .concat(kuesioner && !publik ? [{ judul: "Penelitian", item: [{ href: "/imms/kuesioner", label: "Kuesioner Penelitian", ikon: ClipboardList }] }] : []), [publik, cms, tingkat, kuesioner]);
  const bacaSaja = peran.startsWith("Tamu") || peran.startsWith("Dosen");
  return (
    <MenuKonteks.Provider value={grup}>
      {etalase ? <MenuEtalase grup={grup} publik={publik} nama={nama} peran={peran} menunggu={menunggu} cms={cms} /> : <MenuAtas grup={grup} publik={publik} nama={nama} peran={peran} menunggu={menunggu} cms={cms} kaca={kaca} />}
      <div className="imms-jendela">
        <div className="imms-isi">
          <div className="imms-gulir">
            {bacaSaja && <div className="emas-tamu" role="status"><b>{peran.startsWith("Dosen") ? "Dashboard Dosen Pembimbing" : "Mode pratinjau"}</b>: hanya untuk melihat, data tidak dapat diubah. <form action={keluar} className="inline"><button type="submit" className="tautan">Masuk dengan akun petugas</button></form></div>}
            {!beranda && <div className="imms-alat">
              <h1>{judulHalaman(path, cms)}</h1>
              {!publik && <form action="/imms/pindai" role="search" className="relative ml-auto w-full max-w-[280px]">
                <ScanBarcode size={15} className="redup2 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
                <input name="k" className="isian cari" placeholder="Pindai / ketik barcode alat…" aria-label="Barcode alat" autoComplete="off" />
              </form>}
            </div>}
            {etalase && !beranda && <TabSaudara grup={grup} />}
            {cms?.bilahInfo && <div className="emas-bilah-info" role="note">{cms.bilahInfo}</div>}
            {cms?.halaman[path]?.petunjuk && <div className="emas-petunjuk" role="note"><Info aria-hidden size={15} /><span>{cms.halaman[path].petunjuk}</span></div>}
            {children}<KakiHakCipta /><KisahGulir />
          </div>
        </div>
      </div>
      {(kaca || !publik) && <DockEmas publik={publik} menu={cms?.menu} mati={cms?.mati} />}
      <AksiEmas publik={publik} />
    </MenuKonteks.Provider>
  );
}

/** Halaman tanpa akun (Lapor, Lacak) pada versi 2.0.0 ke atas. masuk = pembukanya sudah masuk akun: bilah menunya tetap ada, dan "Masuk petugas" menjadi "Akun Saya". */
export function KerangkaPublikBaru({ masuk = false, cms, versi, children }: { masuk?: boolean; cms: CmsKerangka; versi: VersiTampilan; children: React.ReactNode }) {
  const kaca = versi === "3.0.0", grup = useMemo(() => terapkanMenu(MENU_PUBLIK, cms.menu, cms.grup), [cms]);
  return (
    <>
      {versiEtalase(versi) ? <MenuEtalase grup={grup} publik masuk={masuk} nama="Pengunjung" peran="Tanpa akun" menunggu={0} cms={cms} /> : <MenuAtas grup={grup} publik masuk={masuk} nama="Pengunjung" peran="Tanpa akun" menunggu={0} cms={cms} kaca={kaca} />}
      <div className="emas-publik">{versiEtalase(versi) && <TabSaudara grup={grup} />}{children}<KakiHakCipta /><KisahGulir /></div>
      {masuk ? <BilahHalamanPublik menu={cms.menu} mati={cms.mati} /> : kaca && <DockEmas publik menu={cms.menu} />}
      <AksiEmas publik={!masuk} />
    </>
  );
}
