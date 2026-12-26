/** Reja nuqtasi, metr: x o'ngga, y pastga */
export type Point = [x: number, y: number];
export type Polygon = Point[];
export type Rectangle = [x0: number, y0: number, x1: number, y1: number];

/** Ko'pburchakning a·x + b·y + c ≥ 0 tomonda qolgan qismi */
export function clip(polygon: Polygon, a: number, b: number, c: number): Polygon {
  const kept: Polygon = [];
  polygon.forEach((p, index) => {
    const q = polygon[(index + 1) % polygon.length];
    const atP = a * p[0] + b * p[1] + c;
    const atQ = a * q[0] + b * q[1] + c;
    if (atP >= 0) kept.push(p);
    if (atP < 0 !== atQ < 0) {
      const t = atP / (atP - atQ);
      kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return kept;
}

export function areaOf(polygon: Polygon) {
  const doubled = polygon.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = polygon[(index + 1) % polygon.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  return Math.abs(doubled) / 2;
}

/** Nuqtalarning bitta o'q bo'yicha chegarasi */
export function rangeOf(points: Polygon, axis: 0 | 1): [from: number, to: number] {
  const values = points.map((point) => point[axis]);
  return [Math.min(...values), Math.max(...values)];
}

/** Tegib turgan yoki orasi `gap` dan oshmaydigan oraliqlarni birlashtiradi */
export function joinRanges(ranges: [from: number, to: number][], gap: number) {
  const joined: [number, number][] = [];
  for (const [from, to] of ranges.toSorted((p, q) => p[0] - q[0])) {
    const last = joined.at(-1);
    if (last && from <= last[1] + gap) last[1] = Math.max(last[1], to);
    else joined.push([from, to]);
  }
  return joined;
}

/** Ko'pburchakning chiziq bilan kesishgan qismi: `axis` o'qi `value` ga teng joyda ikkinchi o'q bo'yicha oraliq */
export function sliceAt(polygon: Polygon, axis: 0 | 1, value: number): [from: number, to: number] | null {
  const other = 1 - axis;
  const hits = polygon.flatMap((p, index) => {
    const q = polygon[(index + 1) % polygon.length];
    const [atP, atQ] = [p[axis] - value, q[axis] - value];
    return atP < 0 === atQ < 0 ? [] : [p[other] + ((q[other] - p[other]) * atP) / (atP - atQ)];
  });
  return hits.length < 2 ? null : [Math.min(...hits), Math.max(...hits)];
}

export function contains(polygon: Polygon, x: number, y: number) {
  return polygon.reduce((inside, [ax, ay], index) => {
    const [bx, by] = polygon[(index + polygon.length - 1) % polygon.length];
    const crosses = ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;
    return crosses ? !inside : inside;
  }, false);
}

/** To'g'ri burchakli reja ichiga sig'adigan, boshqa kengaymaydigan to'rtburchaklar */
export function maxRectangles(plan: Polygon): Rectangle[] {
  const [xs, ys] = ([0, 1] as const).map((axis) => [...new Set(plan.map((point) => point[axis]))].sort((p, q) => p - q));
  const columns = xs.length - 1;
  const rows = ys.length - 1;

  // sums[i][j]: chap yuqori burchakdan i ustun va j qatorgacha uy ichidagi kataklar soni
  const sums = Array.from({ length: columns + 1 }, () => new Array<number>(rows + 1).fill(0));
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const inside = contains(plan, (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2);
      sums[i + 1][j + 1] = sums[i][j + 1] + sums[i + 1][j] - sums[i][j] + Number(inside);
    }
  }
  const isFilled = (left: number, right: number, top: number, bottom: number) =>
    left >= 0 && top >= 0 && right <= columns && bottom <= rows
    && sums[right][bottom] - sums[left][bottom] - sums[right][top] + sums[left][top] === (right - left) * (bottom - top);

  const found: Rectangle[] = [];
  for (let left = 0; left < columns; left++) {
    for (let right = left + 1; right <= columns; right++) {
      for (let top = 0; top < rows; top++) {
        for (let bottom = top + 1; bottom <= rows && isFilled(left, right, top, bottom); bottom++) {
          const grows = isFilled(left - 1, right, top, bottom) || isFilled(left, right + 1, top, bottom)
            || isFilled(left, right, top - 1, bottom) || isFilled(left, right, top, bottom + 1);
          if (!grows) found.push([xs[left], ys[top], xs[right], ys[bottom]]);
        }
      }
    }
  }
  return found;
}
