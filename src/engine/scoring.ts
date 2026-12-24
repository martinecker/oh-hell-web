/** What a round is worth. Every house seems to have its own idea about this. */
export interface Scoring {
  /** For making the bid. */
  madeBonus: number;
  pointsPerTrick: number;
  /** Tricks are paid even when the bid was missed. */
  tricksAlwaysCount: boolean;
  /** Tricks you may be off by before the penalty starts. */
  freeMisses: number;
  penaltyPerExtraMiss: number;
}

/** The largest value of each number. The smallest is 0. */
export const SCORING_LIMITS = { madeBonus: 100, pointsPerTrick: 50, freeMisses: 10, penaltyPerExtraMiss: 50 } as const;

export const HOUSE_SCORING: Scoring = { madeBonus: 10, pointsPerTrick: 4, tricksAlwaysCount: false, freeMisses: 1, penaltyPerExtraMiss: 5 };

export const SCORING_PRESETS: readonly { name: string; scoring: Scoring }[] = [
  { name: 'Our house', scoring: HOUSE_SCORING },
  { name: 'Simple', scoring: { madeBonus: 10, pointsPerTrick: 1, tricksAlwaysCount: false, freeMisses: 0, penaltyPerExtraMiss: 0 } },
  { name: 'Every trick counts', scoring: { madeBonus: 10, pointsPerTrick: 1, tricksAlwaysCount: true, freeMisses: 0, penaltyPerExtraMiss: 0 } },
  { name: 'Wizard', scoring: { madeBonus: 20, pointsPerTrick: 10, tricksAlwaysCount: false, freeMisses: 0, penaltyPerExtraMiss: 10 } },
];

export function scoreRound(s: Scoring, bid: number, tricks: number): number {
  const paid = s.pointsPerTrick * tricks;
  if (bid === tricks) return s.madeBonus + paid;
  const over = Math.max(0, Math.abs(bid - tricks) - s.freeMisses);
  // Not `-penalty * over`, which would make a harmless miss worth -0 points.
  return (s.tricksAlwaysCount ? paid : 0) - s.penaltyPerExtraMiss * over;
}

/** The name of the preset with these numbers, or null for something of one's own. */
export function presetName(s: Scoring): string | null {
  // Free misses mean nothing when a miss costs nothing.
  const key = (x: Scoring) => [x.madeBonus, x.pointsPerTrick, x.tricksAlwaysCount, x.penaltyPerExtraMiss, x.penaltyPerExtraMiss && x.freeMisses].join();
  return SCORING_PRESETS.find((p) => key(p.scoring) === key(s))?.name ?? null;
}

const points = (n: number): string => (n === 1 ? '1 point' : `${n} points`);

export function describeScoring(s: Scoring): string {
  const { madeBonus, pointsPerTrick, tricksAlwaysCount, freeMisses, penaltyPerExtraMiss } = s;
  const made = tricksAlwaysCount
    ? `Every trick you take scores ${points(pointsPerTrick)}, and making your bid adds ${madeBonus}.`
    : `Make your bid for ${points(madeBonus)} plus ${pointsPerTrick} per trick.`;
  const off = freeMisses === 1 ? 'one' : `up to ${freeMisses}`;
  const missed = !penaltyPerExtraMiss
    ? tricksAlwaysCount ? '' : ' Miss it and you score nothing.'
    : !freeMisses
      ? ` Every trick you are off by costs ${points(penaltyPerExtraMiss)}.`
      : ` ${tricksAlwaysCount ? `Missing by ${off} costs nothing.` : `Miss by ${off} and you score nothing.`} Every trick beyond that costs ${points(penaltyPerExtraMiss)}.`;
  return made + missed;
}

/** Checks numbers that come from storage or the network. Null when they make no sense. */
export function cleanScoring(o: unknown): Scoring | null {
  if (typeof o !== 'object' || o === null) return null;
  const s = o as Scoring;
  const fits = (Object.keys(SCORING_LIMITS) as (keyof typeof SCORING_LIMITS)[])
    .every((k) => Number.isInteger(s[k]) && s[k] >= 0 && s[k] <= SCORING_LIMITS[k]);
  if (!fits || typeof s.tricksAlwaysCount !== 'boolean') return null;
  const { madeBonus, pointsPerTrick, tricksAlwaysCount, freeMisses, penaltyPerExtraMiss } = s;
  return { madeBonus, pointsPerTrick, tricksAlwaysCount, freeMisses, penaltyPerExtraMiss };
}
