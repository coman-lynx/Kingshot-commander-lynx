export const HERO_STAR_STAGE_COSTS = Object.freeze([
  1, 1, 2, 2, 2, 2,
  5, 5, 5, 5, 5, 15,
  15, 15, 15, 15, 15, 40,
  40, 40, 40, 40, 40, 100,
  100, 100, 100, 100, 100, 100,
]);

export const HERO_STAR_TOTALS_BY_STAR = Object.freeze([10, 40, 115, 300, 600]);

export function getHeroStarUpCost(currentStage, targetStage) {
  if (!Number.isInteger(currentStage) || !Number.isInteger(targetStage)
    || currentStage < 0 || targetStage > 30 || targetStage < currentStage) {
    throw new RangeError("Hero star stages must be whole numbers from 0 to 30, with target >= current.");
  }
  return HERO_STAR_STAGE_COSTS.slice(currentStage, targetStage).reduce((sum, cost) => sum + cost, 0);
}
