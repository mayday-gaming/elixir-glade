import { describe, expect, it } from 'vitest';
import { computeLayout, pourAngle } from '@/render/layout';

const phone = { viewportWidth: 390, top: 90, bottom: 740 };

describe('computeLayout', () => {
  it('places every vial inside the free area', () => {
    for (const count of [5, 9, 16]) {
      for (const capacity of [4, 5, 6]) {
        const { metrics, positions } = computeLayout(count, capacity, phone);
        expect(positions).toHaveLength(count);
        for (const p of positions) {
          expect(p.x - metrics.width / 2).toBeGreaterThanOrEqual(0);
          expect(p.x + metrics.width / 2).toBeLessThanOrEqual(phone.viewportWidth);
          expect(p.y + metrics.body).toBeLessThanOrEqual(phone.bottom + 1);
        }
      }
    }
  });

  it('never makes vials wider than the maximum', () => {
    expect(
      computeLayout(3, 4, { viewportWidth: 2000, top: 0, bottom: 2000 }).metrics.width,
    ).toBeLessThanOrEqual(62);
  });

  it('tilts emptier vials further to pour', () => {
    const { metrics } = computeLayout(5, 4, phone);
    expect(pourAngle(1, metrics)).toBeGreaterThan(pourAngle(4, metrics));
  });
});
