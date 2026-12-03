export function makeTrialSplits(step = 5) {
  if (!Number.isInteger(step) || step < 1 || step > 100 || 100 % step !== 0) {
    throw new RangeError("step must be a positive integer divisor of 100");
  }
  const splits = [];
  for (let infantry = 0; infantry <= 100; infantry += step) {
    for (let cavalry = 0; cavalry <= 100 - infantry; cavalry += step) {
      const archers = 100 - infantry - cavalry;
      splits.push({
        infantry,
        cavalry,
        archers,
        label: `${infantry} / ${cavalry} / ${archers}`,
      });
    }
  }
  return splits;
}

export function isValidTrialStage(value) {
  if (typeof value !== "string" || !/^\\d{1,3}-\\d{1,2}$/.test(value.trim())) return false;
  const [floor, stage] = value.trim().split("-").map(Number);
  return Number.isSafeInteger(floor) && floor > 0
    && Number.isSafeInteger(stage) && stage > 0;
}

export function isValidTrialTroopCount(value) {
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0;
}

export function isValidTrialProgress(value) {
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0;
}
