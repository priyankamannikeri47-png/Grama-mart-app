import { describe, it, expect } from 'vitest';
import {
  calculateDistanceKm,
  generateInitialProducts,
  initialShops,
  initialOffers,
} from '../data/catalog';

describe('calculateDistanceKm', () => {
  it('should return 0 when source and destination coordinates are identical', () => {
    expect(calculateDistanceKm(16.1691, 74.8239, 16.1691, 74.8239)).toBe(0);
  });

  it('should be symmetric between two coordinates', () => {
    const d1 = calculateDistanceKm(16.1691, 74.8239, 16.178, 74.832);
    const d2 = calculateDistanceKm(16.178, 74.832, 16.1691, 74.8239);
    expect(d1).toBe(d2);
    expect(d1).toBeGreaterThan(0);
  });

  it('should approximate known distance between Gokak and Belagavi (~50-65 km)', () => {
    const dist = calculateDistanceKm(16.1691, 74.8239, 15.8497, 74.4977);
    expect(dist).toBeGreaterThan(45);
    expect(dist).toBeLessThan(65);
  });
});

describe('catalog integrity', () => {
  it('should generate products with unique IDs, valid pricing (price <= mrp), and valid shop references', () => {
    const products = generateInitialProducts();
    const shopNames = new Set(initialShops.map((s) => s.name));
    const ids = new Set<number>();

    expect(products.length).toBeGreaterThan(30);
    for (const p of products) {
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      expect(p.price).toBeGreaterThan(0);
      expect(p.mrp).toBeGreaterThanOrEqual(p.price);
      expect(shopNames.has(p.shop)).toBe(true);
    }
  });

  it('should define offers with positive discount percentages and non-empty codes', () => {
    expect(initialOffers.length).toBeGreaterThan(0);
    for (const offer of initialOffers) {
      expect(offer.code.trim().length).toBeGreaterThan(0);
      expect(offer.discountPct).toBeGreaterThan(0);
      expect(offer.minOrder).toBeGreaterThanOrEqual(0);
    }
  });
});
