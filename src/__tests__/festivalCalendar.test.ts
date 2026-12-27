import { describe, it, expect } from 'vitest';
import {
  getCurrentISTDate,
  getMothersDayDate,
  getScheduleForDate,
  buildDefaultFestivalCampaigns,
  getCampaignStatus,
  resolveActiveCampaigns,
  mergeCampaignsWithDefaults,
  DEFAULT_PROMO_BANNER,
  type FestivalCampaign,
} from '../data/festivalCalendar';

describe('getCurrentISTDate', () => {
  it('should convert a UTC timestamp to the correct Asia/Kolkata calendar date', () => {
    // 2026-12-26T22:00:00Z is 2026-12-27T03:30:00+05:30 in IST
    const utcDate = new Date('2026-12-26T22:00:00.000Z');
    const ist = getCurrentISTDate(utcDate);
    expect(ist.dateStr).toBe('2026-12-27');
    expect(ist.year).toBe(2026);
    expect(ist.month).toBe(12);
    expect(ist.day).toBe(27);
  });

  it('should keep same date when UTC time plus 5h30m stays on the same IST day', () => {
    const utcDate = new Date('2026-08-15T10:00:00.000Z');
    const ist = getCurrentISTDate(utcDate);
    expect(ist.dateStr).toBe('2026-08-15');
  });
});

describe('getMothersDayDate', () => {
  it('should dynamically compute the second Sunday of May window for multiple years', () => {
    // 2026: May 1 is Friday -> 1st Sunday May 3 -> 2nd Sunday May 10
    const y2026 = getMothersDayDate(2026);
    expect(y2026.startDate).toBe('2026-05-07');
    expect(y2026.endDate).toBe('2026-05-11');

    // 2027: May 1 is Saturday -> 1st Sunday May 2 -> 2nd Sunday May 9
    const y2027 = getMothersDayDate(2027);
    expect(y2027.startDate).toBe('2027-05-06');
    expect(y2027.endDate).toBe('2027-05-10');
  });
});

describe('getScheduleForDate', () => {
  const schedules = [
    { year: 2026, startDate: '2026-01-12', endDate: '2026-01-16' },
    { year: 2027, startDate: '2027-01-12', endDate: '2027-01-16' },
  ];

  it('should return the active schedule when date falls within a window', () => {
    expect(getScheduleForDate(schedules, '2026-01-14')).toEqual({
      startDate: '2026-01-12',
      endDate: '2026-01-16',
    });
  });

  it('should return the nearest upcoming schedule when between windows', () => {
    expect(getScheduleForDate(schedules, '2026-06-01')).toEqual({
      startDate: '2027-01-12',
      endDate: '2027-01-16',
    });
  });

  it('should return the latest schedule when after all windows and null for empty schedules', () => {
    expect(getScheduleForDate(schedules, '2030-01-01')).toEqual({
      startDate: '2027-01-12',
      endDate: '2027-01-16',
    });
    expect(getScheduleForDate([], '2026-01-14')).toBeNull();
  });
});

describe('buildDefaultFestivalCampaigns', () => {
  it('should include all 22 required Indian festivals with valid schedules and promo codes', () => {
    const campaigns = buildDefaultFestivalCampaigns('2026-12-27');
    expect(campaigns.length).toBeGreaterThanOrEqual(22);

    const ids = new Set(campaigns.map((c) => c.id));
    expect(ids.size).toBe(campaigns.length);

    for (const c of campaigns) {
      expect(c.name.trim().length).toBeGreaterThan(0);
      expect(c.promoCode.trim().length).toBeGreaterThan(0);
      expect(c.startDate <= c.endDate).toBe(true);
      expect(c.schedules.length).toBeGreaterThan(0);
    }
  });
});

describe('getCampaignStatus', () => {
  const sample: FestivalCampaign = {
    ...DEFAULT_PROMO_BANNER,
    id: 'test-fest',
    active: true,
    manualOverride: false,
    startDate: '2026-10-20',
    endDate: '2026-10-25',
    schedules: [{ year: 2026, startDate: '2026-10-20', endDate: '2026-10-25' }],
  };

  it('should return inactive when active is false', () => {
    expect(getCampaignStatus({ ...sample, active: false }, '2026-10-22')).toBe('inactive');
  });

  it('should return override when active and manualOverride is true', () => {
    expect(getCampaignStatus({ ...sample, manualOverride: true }, '2026-01-01')).toBe('override');
  });

  it('should classify active, upcoming, and expired dates accurately', () => {
    expect(getCampaignStatus(sample, '2026-10-22')).toBe('active');
    expect(getCampaignStatus(sample, '2026-10-01')).toBe('upcoming');
    expect(getCampaignStatus(sample, '2026-11-10')).toBe('expired');
  });
});

describe('resolveActiveCampaigns', () => {
  it('should detect overlapping Christmas and New Year campaigns on 2026-12-27 ordered by priority', () => {
    const all = buildDefaultFestivalCampaigns('2026-12-27');
    const resolved = resolveActiveCampaigns(all, '2026-12-27');
    expect(resolved.isFallback).toBe(false);
    expect(resolved.isOverrideMode).toBe(false);
    expect(resolved.campaigns.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < resolved.campaigns.length; i++) {
      expect(resolved.campaigns[i - 1].priority).toBeGreaterThanOrEqual(resolved.campaigns[i].priority);
    }
  });

  it('should return the default Grama Mart promotional banner when no festival is active', () => {
    const all = buildDefaultFestivalCampaigns('2026-06-15');
    const resolved = resolveActiveCampaigns(all, '2026-06-15');
    expect(resolved.isFallback).toBe(true);
    expect(resolved.campaigns).toEqual([DEFAULT_PROMO_BANNER]);
  });

  it('should place manually overridden campaign first and mark override mode', () => {
    const all = buildDefaultFestivalCampaigns('2026-06-15').map((c) =>
      c.id === 'diwali' ? { ...c, manualOverride: true, active: true } : c
    );
    const resolved = resolveActiveCampaigns(all, '2026-06-15');
    expect(resolved.isOverrideMode).toBe(true);
    expect(resolved.isFallback).toBe(false);
    expect(resolved.campaigns[0].id).toBe('diwali');
  });

  it('should never return inactive or expired festivals when not overridden', () => {
    const all = buildDefaultFestivalCampaigns('2026-12-27').map((c) => ({ ...c, active: false }));
    const resolved = resolveActiveCampaigns(all, '2026-12-27');
    expect(resolved.isFallback).toBe(true);
    expect(resolved.campaigns[0].id).toBe(DEFAULT_PROMO_BANNER.id);
  });
});

describe('mergeCampaignsWithDefaults', () => {
  it('should return defaults when saved campaigns are null or empty', () => {
    const merged = mergeCampaignsWithDefaults(null, '2026-12-27');
    expect(merged.length).toBeGreaterThanOrEqual(22);
    expect(mergeCampaignsWithDefaults([], '2026-12-27').length).toBeGreaterThanOrEqual(22);
  });

  it('should preserve custom admin campaigns and admin edits to existing festivals', () => {
    const custom: FestivalCampaign = {
      ...DEFAULT_PROMO_BANNER,
      id: 'custom-gokak-fair',
      name: 'Gokak Village Fair',
      isCustom: true,
      isDefault: false,
    };
    const merged = mergeCampaignsWithDefaults(
      [custom, { ...buildDefaultFestivalCampaigns('2026-12-27')[0], name: 'Updated Festival Name' }],
      '2026-12-27'
    );
    expect(merged.some((c) => c.id === 'custom-gokak-fair')).toBe(true);
    expect(merged.some((c) => c.name === 'Updated Festival Name')).toBe(true);
    expect(merged.length).toBeGreaterThanOrEqual(23);
  });
});
