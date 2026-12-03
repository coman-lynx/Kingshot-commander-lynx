export type TrialSplit = { infantry: number; cavalry: number; archers: number; label: string };
export function makeTrialSplits(step?: number): TrialSplit[];
export function isValidTrialStage(value: string): boolean;
export function isValidTrialTroopCount(value: unknown): boolean;
export function isValidTrialProgress(value: unknown): boolean;
