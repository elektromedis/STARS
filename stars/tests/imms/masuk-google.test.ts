/** Uji masuk dengan Google: hanya email yang dikelola Google, dan hanya akun yang sudah ada, disetujui, dan aktif. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-google-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
let prisma: typeof import("../../src/lib/prisma").prisma, g: typeof import("../../src/lib/masuk-google");

before(async () => {
  if (!lewati) execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma")); g = await import("../../src/lib/masuk-google");
  if (lewati) return;
  const akun = (email: string, d: object = {}) => prisma.pengguna.create({ data: { email, nama: email, sandiHash: "!", ...d } });
  await akun("aktif@gmail.com", { peran: "Operator" });
  await akun("menunggu@gmail.com", { aktif: false, menunggu: true });
  await akun("mati@gmail.com", { aktif: false });
  await akun("kunci@gmail.com", { terkunciSampai: new Date(Date.now() + 60_000) });
  await akun("budi.santoso"); // pegawai tanpa email
});
after(async () => { await prisma?.$disconnect(); rmSync(dir, { recursive: true, force: true }); });

test("hanya Gmail atau Google Workspace yang terverifikasi", () => {
  assert.equal(g.emailDariGoogle({ email: " Aktif@Gmail.com ", email_verified: true }), "aktif@gmail.com");
  assert.equal(g.emailDariGoogle({ email: "a@rs.go.id", email_verified: true, hd: "rs.go.id" }), "a@rs.go.id");
  for (const p of [null, {}, { email: "a@gmail.com" }, { email: "a@gmail.com", email_verified: false }, { email: "a@yahoo.com", email_verified: true }, { email: "a@gmail.com.jahat.id", email_verified: true }, { email: "x", email_verified: true }]) assert.equal(g.emailDariGoogle(p), null, JSON.stringify(p));
});

test("akun aktif terbuka dengan perannya sendiri; yang lain ditolak dan tidak ada akun baru", { skip: lewati }, async () => {
  const masuk = (email: string) => g.akunDariGoogle({ email, email_verified: true }, null);
  const ok = await masuk("AKTIF@gmail.com");
  assert.ok("akun" in ok); assert.equal(ok.akun.peran, "Operator"); assert.equal(ok.akun.email, "aktif@gmail.com");
  const jumlah = await prisma.pengguna.count();
  for (const [email, sebab] of [["asing@gmail.com", "belum"], ["menunggu@gmail.com", "menunggu"], ["mati@gmail.com", "nonaktif"], ["kunci@gmail.com", "terkunci"], ["budi.santoso", "tolak"]]) assert.deepEqual(await masuk(email), { sebab }, email);
  assert.equal(await prisma.pengguna.count(), jumlah);
});

test("tombol Google hanya siap bila kedua kunci terisi", () => {
  const { AUTH_GOOGLE_ID: a, AUTH_GOOGLE_SECRET: b } = process.env;
  process.env.AUTH_GOOGLE_ID = "x"; delete process.env.AUTH_GOOGLE_SECRET; assert.equal(g.googleSiap(), false);
  process.env.AUTH_GOOGLE_SECRET = "y"; assert.equal(g.googleSiap(), true);
  for (const [k, v] of [["AUTH_GOOGLE_ID", a], ["AUTH_GOOGLE_SECRET", b]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v;
});
