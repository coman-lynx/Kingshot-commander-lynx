import test from "node:test";
import assert from "node:assert/strict";
import { makeTrialSplits, isValidTrialStage, isValidTrialTroopCount, isValidTrialProgress } from "../src/lib/mystic-trials.js";

test("Mystic Trials enumerates exactly 231 unique 5% splits", () => {
  const splits = makeTrialSplits(5);
  assert.equal(splits.length, 231);
  assert.equal(new Set(splits.map((split) => split.label)).size, 231);
  for (const split of splits) {
    assert.equal(split.infantry + split.cavalry + split.archers, 100);
    assert.equal(split.infantry % 5, 0);
    assert.equal(split.cavalry % 5, 0);
    assert.equal(split.archers % 5, 0);
  }
});

test("Mystic Trials rejects invalid split steps", () => {
  assert.throws(() => makeTrialSplits(0), RangeError);
  assert.throws(() => makeTrialSplits(3), RangeError);
  assert.throws(() => makeTrialSplits(101), RangeError);
});

test("stage identifiers must be positive floor-stage pairs", () => {
  assert.equal(isValidTrialStage("49-6"), true);
  assert.equal(isValidTrialStage("1-1"), true);
  for (const value of ["", "0-1", "1-0", "1", "1-1-1", "abc-2", "1.5-2", "9999-1"]) {
    assert.equal(isValidTrialStage(value), false, String(value));
  }
});

test("troop counts and progress values must be nonnegative safe integers", () => {
  assert.equal(isValidTrialTroopCount("150000"), true);
  assert.equal(isValidTrialTroopCount("0"), true);
  assert.equal(isValidTrialTroopCount("-1"), false);
  assert.equal(isValidTrialTroopCount("1.5"), false);
  assert.equal(isValidTrialProgress("1829"), true);
  assert.equal(isValidTrialProgress("-2"), false);
  assert.equal(isValidTrialProgress("2.2"), false);
});
