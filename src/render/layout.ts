/** Pure layout maths: how big the vials are and where they stand. Unit-testable, DOM-free. */

export interface VialMetrics {
  /** Vial body width. */
  width: number;
  /** Height of one liquid layer. */
  segment: number;
  /** Height of the vial body. */
  body: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface LayoutBounds {
  readonly viewportWidth: number;
  /** Top of the free area (below the header). */
  readonly top: number;
  /** Bottom of the free area (above the charm bar). */
  readonly bottom: number;
}

export interface Layout {
  readonly metrics: VialMetrics;
  /** Mouth centre of each vial. */
  readonly positions: Point[];
}

const MAX_VIAL_WIDTH = 62;
const MAX_CONTENT_WIDTH = 820;
const MAX_ROWS = 4;

export function computeLayout(count: number, capacity: number, bounds: LayoutBounds): Layout {
  const areaH = Math.max(220, bounds.bottom - bounds.top);
  const areaW = Math.min(bounds.viewportWidth, MAX_CONTENT_WIDTH) - 20;
  const bodyRatio = 0.95 * capacity + 0.55;

  let rows = 1;
  let width = 0;
  for (let r = 1; r <= MAX_ROWS; r++) {
    const perRow = Math.ceil(count / r);
    const w = Math.min((areaW / perRow) * 0.6, areaH / r / (bodyRatio + 1.25), MAX_VIAL_WIDTH);
    if (r === 1 || w > width * 1.04) {
      rows = r;
      width = w;
    }
  }

  const metrics: VialMetrics = { width, segment: width * 0.95, body: width * bodyRatio };
  const rowHeight = metrics.body + width * 1.25;
  const totalHeight = rows * rowHeight - width * 0.5;
  let y = bounds.top + Math.max(0, (areaH - totalHeight) / 2) + width * 0.75;

  const positions: Point[] = [];
  let placed = 0;
  for (let row = 0; row < rows; row++) {
    const inRow = Math.ceil((count - placed) / (rows - row));
    const spacing = Math.min(areaW / inRow, width * 2.15);
    for (let q = 0; q < inRow; q++) {
      positions.push({ x: bounds.viewportWidth / 2 + (q - (inRow - 1) / 2) * spacing, y });
    }
    placed += inRow;
    y += rowHeight;
  }
  return { metrics, positions };
}

/** Height of a vial body that holds `capacity` layers. */
export function bodyHeight(capacity: number, width: number): number {
  return width * (0.95 * capacity + 0.55);
}

/** Tilt angle at which a vial of height `body` holding `fill` layers starts to pour from its lip. */
export function pourAngle(fill: number, m: VialMetrics, body = m.body): number {
  return Math.min(1.45, Math.atan2(2 * (body - fill * m.segment), m.width));
}
