import test from "node:test";
import assert from "node:assert/strict";
import { teksTerang } from "../../src/lib/latar";

test("warna teks terang menandai latar gelap", () => {
  assert.equal(teksTerang("rgb(245, 247, 246)"), true);
  assert.equal(teksTerang("rgba(255, 255, 255, 0.7)"), true);
  assert.equal(teksTerang("color(srgb 0.9 0.95 0.94)"), true);
  assert.equal(teksTerang("oklch(0.95 0.01 180)"), true);
  assert.equal(teksTerang("rgb(12, 16, 15)"), false);
  assert.equal(teksTerang("color(srgb 0.05 0.06 0.06 / 0.8)"), false);
});

test("teks bening atau warna asing dilewati", () => {
  assert.equal(teksTerang("rgba(0, 0, 0, 0)"), null);
  assert.equal(teksTerang(""), null);
});
