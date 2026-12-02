import test from "node:test";
import assert from "node:assert/strict";
import { isValidPageNote, isValidPageRating } from "../src/client/page-feedback.ts";

test("page feedback accepts only integer ratings from one to five", () => {
  for (let rating = 1; rating <= 5; rating += 1) assert.equal(isValidPageRating(rating), true);
  for (const rating of [0, 6, 1.5, "5", null, undefined]) assert.equal(isValidPageRating(rating), false);
});

test("page feedback notes are optional but limited to 500 characters", () => {
  assert.equal(isValidPageNote(""), true);
  assert.equal(isValidPageNote("  ".repeat(2)), true);
  assert.equal(isValidPageNote("x".repeat(500)), true);
  assert.equal(isValidPageNote("x".repeat(501)), false);
});
