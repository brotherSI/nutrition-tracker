import assert from "node:assert/strict";
import { test } from "node:test";
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, oneDecimal } from "./units.ts";

test("pounds and kilograms round-trip", () => {
  assert.equal(oneDecimal(lbToKg(220)), 99.8);
  assert.equal(oneDecimal(kgToLb(80)), 176.4);
  assert.ok(Math.abs(kgToLb(lbToKg(150)) - 150) < 1e-9);
});

test("feet and inches to centimetres", () => {
  assert.ok(Math.abs(feetInchesToCm(5, 11) - 180.34) < 1e-9);
  assert.ok(Math.abs(feetInchesToCm(6, 0) - 182.88) < 1e-9);
});

test("centimetres to whole feet and inches, carrying 12 inches into a foot", () => {
  assert.deepEqual(cmToFeetInches(180), { feet: 5, inches: 11 });
  assert.deepEqual(cmToFeetInches(182.5), { feet: 6, inches: 0 });
  assert.deepEqual(cmToFeetInches(152.4), { feet: 5, inches: 0 });
});
