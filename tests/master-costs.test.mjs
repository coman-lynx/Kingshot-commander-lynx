import test from "node:test";
import assert from "node:assert/strict";
import { sumMasterSkillCost } from "../src/lib/master-costs.js";

test("Master costs include only upgrades after the saved level through the chosen target", () => {
  const manuscripts = [0, 300, 600, 900, 1200, 1500];
  const learningXp = [0, 25800, 51600, 77400, 103200, 129600];
  assert.equal(sumMasterSkillCost(manuscripts, 0, 1, 5), 0);
  assert.equal(sumMasterSkillCost(manuscripts, 1, 2, 5), 300);
  assert.equal(sumMasterSkillCost(manuscripts, 2, 4, 5), 1500);
  assert.equal(sumMasterSkillCost(learningXp, 1, 4, 5), 154800);
  assert.equal(sumMasterSkillCost(manuscripts, 5, 5, 5), 0);
});

test("partial source arrays calculate only fully covered targets", () => {
  assert.equal(sumMasterSkillCost([0, 100, 200, 300, 400], 1, 5, 5), 1000);
  assert.equal(sumMasterSkillCost([0, 100, 200, 300, 400], 1, 6, 6), null);
});

test("incomplete source arrays do not return a misleading partial total", () => {
  assert.equal(sumMasterSkillCost([0, 100, 200], 1, 5, 5), null);
  assert.equal(sumMasterSkillCost([0, 100, null, 300], 1, 3, 3), null);
  assert.equal(sumMasterSkillCost(undefined, 0, 1, 5), null);
});

test("invalid level ranges are rejected", () => {
  for (const args of [
    [[0, 100], -1, 1, 1],
    [[0, 100], 2, 1, 2],
    [[0, 100], 0, 3, 2],
    [[0, 100], 1.5, 2, 2],
  ]) assert.equal(sumMasterSkillCost(...args), null);
});
