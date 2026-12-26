/** Bagian instrumentation yang hanya berjalan di runtime Node (dipisah agar tidak ikut dibundel untuk edge). */
export async function mulai() {
  // SQLite: mode WAL (baca & tulis tidak saling menunggu) + tunggu kunci 5 detik — tetap gesit dengan ribuan alat & banyak pengguna.
  if ((process.env.DATABASE_URL ?? "").startsWith("file:")) {
    const { prisma } = await import("./lib/prisma");
    await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL;").catch(() => {});
    await prisma.$queryRawUnsafe("PRAGMA busy_timeout=5000;").catch(() => {});
    await prisma.$queryRawUnsafe("PRAGMA synchronous=NORMAL;").catch(() => {});
  }
  const { bootstrap } = await import("./lib/bootstrap");
  await bootstrap().catch((e) => console.error("[bootstrap] gagal:", e));
  // Sinkron TRILUX berkala (hanya bila TRILUX_DB_URL diisi). Menit diatur lewat TRILUX_SINKRON_MENIT (0 = manual saja).
  const menit = Number(process.env.TRILUX_SINKRON_MENIT ?? 15);
  if (process.env.TRILUX_DB_URL && menit > 0) {
    const { sinkronTrilux } = await import("./lib/sinkron-trilux");
    const putar = () => sinkronTrilux().catch((e) => console.error("[sinkron TRILUX] gagal:", (e as Error).message));
    setTimeout(putar, 60_000);
    setInterval(putar, menit * 60_000);
  }
  // Sinkron SIMGPS (tarik hanya-baca) — hanya bila SIMGPS_SYNC_ENABLED=true (instalasi On-Premise/VPS, bukan Vercel).
  // Jadwal: SIMGPS_SYNC_CRON (WIB), bawaan "0 2,13 * * *" = 02:00 & 13:00.
  if (process.env.SIMGPS_SYNC_ENABLED === "true" && process.env.STARS_MODE !== "internet") {
    const { cocokCron, cronValid, CRON_BAWAAN } = await import("./lib/integrations/simgps/jadwal");
    const expr = process.env.SIMGPS_SYNC_CRON || CRON_BAWAAN;
    if (!cronValid(expr)) console.error(`[simgps] SIMGPS_SYNC_CRON tidak valid: ${expr}`);
    else {
      let menitTerakhir = "";
      setInterval(async () => {
        const kini = new Date(), kunci = kini.toISOString().slice(0, 16);
        if (kunci === menitTerakhir || !cocokCron(expr, kini)) return;
        menitTerakhir = kunci;
        const { jalankanSinkron } = await import("./lib/integrations/simgps/sync");
        jalankanSinkron({ trigger: "CRON", log: (x) => console.log(`[simgps] ${x}`) }).catch((e) => console.error("[simgps] gagal:", (e as Error).message));
      }, 20_000);
    }
  }
  // Sinkron TRILUX CMMS PLUS (tarik hanya-baca data kalibrasi) — hanya bila TRILUXPLUS_SYNC_ENABLED=true.
  // Jadwal: TRILUXPLUS_SYNC_CRON (WIB), bawaan "30 2,13 * * *" = 02:30 & 13:30 (bergeser 30 menit dari SIMGPS).
  if (process.env.TRILUXPLUS_SYNC_ENABLED === "true" && process.env.STARS_MODE !== "internet") {
    const { cocokCron, cronValid } = await import("./lib/integrations/simgps/jadwal");
    const { CRON_TP_BAWAAN } = await import("./lib/integrations/triluxplus/sync");
    const expr = process.env.TRILUXPLUS_SYNC_CRON || CRON_TP_BAWAAN;
    if (!cronValid(expr)) console.error(`[triluxplus] TRILUXPLUS_SYNC_CRON tidak valid: ${expr}`);
    else {
      let menitTerakhir = "";
      setInterval(async () => {
        const kini = new Date(), kunci = kini.toISOString().slice(0, 16);
        if (kunci === menitTerakhir || !cocokCron(expr, kini)) return;
        menitTerakhir = kunci;
        const { sinkronTriluxPlus } = await import("./lib/integrations/triluxplus/sync");
        sinkronTriluxPlus({ trigger: "CRON", log: (x) => console.log(`[triluxplus] ${x}`) }).catch((e) => console.error("[triluxplus] gagal:", (e as Error).message));
      }, 20_000);
    }
  }
  // Koreksi nilai EM dari Google Sheets, bawaan 00.00 WIB; hanya bila EM_SHEET_SYNC_ENABLED=true. Akun pengguna tidak pernah disinkron otomatis.
  if (process.env.EM_SHEET_SYNC_ENABLED === "true" && process.env.STARS_MODE !== "internet") {
    const { cocokCron, cronValid } = await import("./lib/integrations/simgps/jadwal");
    const { CRON_EM_BAWAAN, terapkanEm } = await import("./lib/sinkron-em-sheet");
    const expr = process.env.EM_SHEET_SYNC_CRON || CRON_EM_BAWAAN;
    if (!cronValid(expr)) console.error(`[em-sheet] EM_SHEET_SYNC_CRON tidak valid: ${expr}`);
    else {
      let menitTerakhir = "";
      setInterval(() => {
        const kini = new Date(), kunci = kini.toISOString().slice(0, 16);
        if (kunci === menitTerakhir || !cocokCron(expr, kini)) return;
        menitTerakhir = kunci;
        terapkanEm(null, null).catch((e) => console.error("[em-sheet] gagal:", (e as Error).message));
      }, 20_000);
    }
  }
  // Sinkron nomenklatur dari Google Spreadsheet (searah, hanya baca) tiap 15 menit; diam bila tautan belum diisi di EMAS › Sinkron Data.
  if (process.env.STARS_MODE !== "internet") {
    const { sinkronNomenklatur, MENIT_SINKRON } = await import("./lib/nomenklatur-sheet");
    const tarik = () => { sinkronNomenklatur().catch((e) => console.error("[nomenklatur] gagal:", (e as Error).message)); };
    setTimeout(tarik, 45_000);
    setInterval(tarik, MENIT_SINKRON * 60_000);
  }
  // Kirim ringkasan perubahan data ke email/WA petugas (NOTIF_KIRIM_MENIT, bawaan 10; 0 = mati).
  const mNotif = Number(process.env.NOTIF_KIRIM_MENIT ?? 10);
  if (mNotif > 0) {
    const { kirimNotifPerubahan } = await import("./lib/notif-kirim");
    setInterval(() => { kirimNotifPerubahan().catch((e) => console.error("[notif] gagal:", (e as Error).message)); }, mNotif * 60_000);
    // Konfirmasi pekerjaan & pengingat jadwal/kalibrasi (sekali per peristiwa; pengingat 07.00-20.00 WIB).
    if (process.env.STARS_MODE !== "internet") {
      const { kirimNotifKerja } = await import("./lib/notif-kerja");
      setTimeout(() => kirimNotifKerja().catch((e) => console.error("[notif-kerja] gagal:", (e as Error).message)), 90_000);
      setInterval(() => { kirimNotifKerja().catch((e) => console.error("[notif-kerja] gagal:", (e as Error).message)); }, mNotif * 60_000);
      // Laporan kerusakan yang belum terkabari (di luar jam kirim atau tadi gagal); pengiriman utamanya seketika saat laporan masuk.
      const { kabariLaporanTertunda } = await import("./lib/notif-laporan");
      setInterval(() => { kabariLaporanTertunda().catch((e) => console.error("[notif-laporan] gagal:", (e as Error).message)); }, mNotif * 60_000);
    }
  }
  // Karyawan AI otomatis: cek jadwal tiap menit (atur di Admin → Karyawan AI; KARYAWAN_AI=0 untuk mematikan penjadwal).
  if (process.env.KARYAWAN_AI !== "0" && process.env.STARS_MODE !== "internet") {
    const { putaranJadwal } = await import("./lib/karyawan-ai");
    setInterval(() => { putaranJadwal().catch((e) => console.error("[karyawan-ai] gagal:", (e as Error).message)); }, 60_000);
  }
}
