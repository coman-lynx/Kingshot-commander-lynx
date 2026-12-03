import test from "node:test";
import assert from "node:assert/strict";
import { HERO_STAR_STAGE_COSTS, HERO_STAR_TOTALS_BY_STAR, getHeroStarUpCost } from "../src/lib/hero-shards.js";

test("canonical shard schedule has 30 tiers and matches each published star total", () => {
  assert.equal(HERO_STAR_STAGE_COSTS.length, 30);
  for (let star = 0; star < 5; star += 1) {
    const tiers = HERO_STAR_STAGE_COSTS.slice(star * 6, (star + 1) * 6);
    assert.equal(tiers.reduce((sum, value) => sum + value, 0), HERO_STAR_TOTALS_BY_STAR[star]);
  }
  assert.equal(HERO_STAR_TOTALS_BY_STAR.reduce((sum, value) => sum + value, 0), 1065);
});

test("0 to 5 stars costs 1,065 shards and recruitment makes it 1,075", () => {
  const starUp = getHeroStarUpCost(0, 30);
  assert.equal(starUp, 1065);
  assert.equal(starUp + 10, 1075);
});

test("partial progress calculates only the remaining tiers", () => {
  assert.equal(getHeroStarUpCost(0, 6), 10);
  assert.equal(getHeroStarUpCost(6, 12), 40);
  assert.equal(getHeroStarUpCost(12, 18), 115);
  assert.equal(getHeroStarUpCost(18, 24), 300);
  assert.equal(getHeroStarUpCost(24, 30), 600);
  assert.equal(getHeroStarUpCost(6, 30), 1055);
  assert.equal(getHeroStarUpCost(30, 30), 0);
});

test("invalid stages are rejected instead of producing misleading totals", () => {
  for (const [current, target] of [[-1, 5], [0, 31], [10, 9], [1.5, 4], ["0", 4]]) {
    assert.throws(() => getHeroStarUpCost(current, target), RangeError);
  }
});
