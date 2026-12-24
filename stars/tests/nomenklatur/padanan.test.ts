/** Unit test padanan nomenklatur (ASPAK, SIMAK BMD, SIERA). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cocokPadanan, namaDariKatalog, PADANAN, padananAlat, STATUS_PADANAN } from "../../src/lib/padanan-nomenklatur";

test("data padanan utuh: nama unik, status dikenal, kode sesuai status", () => {
  assert.equal(new Set(PADANAN.map((p) => p.nama.toLowerCase())).size, PADANAN.length);
  for (const p of PADANAN) for (const a of [p.aspak, p.simak, p.siera]) {
    assert.ok(STATUS_PADANAN.includes(a.status), p.nama);
    assert.equal(a.status === "Tidak ada", a.kode === "", p.nama);
  }
  for (const p of PADANAN) if (p.simak.kode) assert.match(p.simak.kode, /^\d{12}$/, p.nama);
});

test("padananAlat: abaikan huruf besar dan spasi; nama asing null", () => {
  assert.equal(padananAlat("  infusion  PUMP ")?.simak.kode, "132070101080");
  assert.equal(padananAlat("alat yang tidak ada"), null);
});

test("pencarian lewat kode dan nama katalog", () => {
  const ip = padananAlat("Infusion pump")!;
  assert.ok(cocokPadanan(ip, "20902035") && cocokPadanan(ip, "132070101080") && cocokPadanan(ip, ""));
  assert.ok(!cocokPadanan(ip, "99999"));
  assert.ok(namaDariKatalog("132070101080").includes("Infusion pump"));
  assert.ok(namaDariKatalog("defibrilator").some((n) => /AED/.test(n)));
  assert.deepEqual(namaDariKatalog("ab"), []);
});

test("LED: ada di SIMAK BMD, tidak ada di SIERA", () => {
  const led = padananAlat("LED")!;
  assert.ok(led.simak.kode); assert.equal(led.siera.status, "Tidak ada");
});
