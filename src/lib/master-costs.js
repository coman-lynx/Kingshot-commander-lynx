export function sumMasterSkillCost(costs, fromLevel, toLevel, maxLevel) {
  if (!Number.isInteger(fromLevel) || !Number.isInteger(toLevel) ||
      !Number.isInteger(maxLevel) || fromLevel < 0 || toLevel < fromLevel ||
      toLevel > maxLevel) return null;
  if (!Array.isArray(costs) || costs.length <= toLevel) return null;
  let total = 0;
  for (let level = fromLevel; level < toLevel; level += 1) {
    const cost = costs[level];
    if (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0) return null;
    total += cost;
  }
  return total;
}
