import { describe, it, expect } from 'vitest';
import { toDateInputValue, withDate } from './date';

// Built from local parts, so the assertions hold in any time zone.
const earlyMorning = new Date(2026, 2, 5, 1, 30).toISOString();

describe('toDateInputValue', () => {
  it('gives the local day, not the UTC one', () => {
    expect(toDateInputValue(earlyMorning)).toBe('2026-03-05');
  });
});

describe('withDate', () => {
  it('changes the day and keeps the time of day', () => {
    expect(withDate(earlyMorning, '2025-12-31')).toBe(new Date(2025, 11, 31, 1, 30).toISOString());
  });

  it('leaves the date alone for empty or half-typed input', () => {
    expect(withDate(earlyMorning, '')).toBe(earlyMorning);
    expect(withDate(earlyMorning, '0002-03-05')).toBe(earlyMorning);
  });
});
