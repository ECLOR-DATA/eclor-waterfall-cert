
export interface YRangeItem {
  type: "pillar" | "up" | "down";
  y0: number;
  y1: number;
  actualVal: number;
}

export interface YRangeOptions {
  maxVisual: number;
  minVisual: number;
  minRunning: number;
  marginPct: number;
  yMinOffsetPct: number;
  userMode: "cumulative" | "comparison";
}

export interface YRangeResult {
  yMin: number;
  yMax: number;
  allPillarsPositive: boolean;
  allPillarsNegative: boolean;
}

export function computeYRange(items: YRangeItem[], opts: YRangeOptions): YRangeResult {
  const {
    maxVisual,
    minVisual,
    minRunning,
    marginPct,
    yMinOffsetPct,
    userMode
  } = opts;

  const refMin = Math.min(minRunning, minVisual);
  const refMax = maxVisual;
  const range = refMax - refMin;
  let yMax = refMax + range * marginPct * 1.5;
  let yMin = refMin - range * marginPct;

  if (refMin >= 0) yMin = 0;
  if (refMax <= 0) yMax = 0;

  const pillarItems = items.filter((it) => it.type === "pillar");
  const allPillarsPositive =
    pillarItems.length > 0 && pillarItems.every((p) => p.actualVal > 0);
  const allPillarsNegative =
    pillarItems.length > 0 && pillarItems.every((p) => p.actualVal < 0);

  const clampedOffset = Math.max(0, Math.min(95, yMinOffsetPct));
  if (userMode === "comparison" && clampedOffset > 0) {
    if (allPillarsPositive) {
      const requestedThreshold = maxVisual * (clampedOffset / 100);
      const minPillarTop = pillarItems.reduce(
        (m, p) => Math.min(m, p.y1),
        Infinity
      );
      const minPillarHeight = Math.abs(maxVisual) * 0.01;
      const safetyCap = minPillarTop - minPillarHeight;
      yMin = Math.min(requestedThreshold, safetyCap, maxVisual * 0.95);
      const newRange = maxVisual - yMin;
      yMax = maxVisual + newRange * marginPct * 1.5;
    } else if (allPillarsNegative) {
      const requestedCeiling = minVisual * (clampedOffset / 100);
      const maxPillarBot = pillarItems.reduce(
        (m, p) => Math.max(m, p.y0),
        -Infinity
      );
      const minPillarHeight = Math.abs(minVisual) * 0.01;
      const safetyCap = maxPillarBot + minPillarHeight;
      yMax = Math.max(requestedCeiling, safetyCap, minVisual * 0.95);
      const newRange = yMax - minVisual;
      yMin = minVisual - newRange * marginPct * 1.5;
    }
  }

  return { yMin, yMax, allPillarsPositive, allPillarsNegative };
}
export interface RangeRoomNeed {
  lo: number;
  hi: number;
  up: number;
  down: number;
}

export function extendRangeForRoom(
  yMin: number,
  yMax: number,
  needs: ReadonlyArray<RangeRoomNeed>,
  lengthPx: number
): { yMin: number; yMax: number } {
  if (!(lengthPx > 0) || needs.length === 0 || !(yMax > yMin)) return { yMin, yMax };
  const cap = 0.45;
  let lo = yMin;
  let hi = yMax;
  for (let pass = 0; pass < 6; pass++) {
    let nextHi = hi;
    let nextLo = lo;
    for (const n of needs) {
      const u = Math.min(cap, Math.max(0, n.up) / lengthPx);
      const d = Math.min(cap, Math.max(0, n.down) / lengthPx);
      if (u > 0) nextHi = Math.max(nextHi, (n.hi - u * lo) / (1 - u));
      if (d > 0) nextLo = Math.min(nextLo, (n.lo - d * hi) / (1 - d));
    }
    if (nextHi === hi && nextLo === lo) break;
    hi = nextHi;
    lo = nextLo;
  }
  return { yMin: lo, yMax: hi };
}
