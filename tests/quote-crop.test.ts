import assert from "node:assert/strict";
import { test } from "node:test";
import { squareCrop } from "../lib/quote-crop";

test("square crop frames landscape and portrait images within their bounds", () => {
  assert.deepEqual(squareCrop(1200, 800, 1, 50, 50), { size: 800, left: 200, top: 0 });
  assert.deepEqual(squareCrop(800, 1200, 2, 100, 100), { size: 400, left: 400, top: 800 });
  assert.deepEqual(squareCrop(700, 700, 1, 50, 50), { size: 700, left: 0, top: 0 });
});
