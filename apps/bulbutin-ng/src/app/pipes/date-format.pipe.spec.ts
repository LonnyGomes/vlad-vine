import { DateFormatPipe, DateRangePipe, formatDateRange } from './date-format.pipe';

describe('DateFormatPipe', () => {
  const pipe = new DateFormatPipe();

  it('formats strings and dates', () => {
    expect(pipe.transform('2025-10-07T15:30:00')).toBe('7 Oct 2025, 15:30');
    expect(pipe.transform(new Date('2025-10-15T15:30:00'))).toBe('15 Oct 2025, 15:30');
  });

  it('labels approximate calendar dates and hides the sorting time', () => {
    const photo = { timestamp: new Date('2026-01-26T12:00:00Z'), dateEstimated: true };
    expect(pipe.transform(photo)).toBe('Around 26 Jan 2026');
    expect(pipe.transform(photo, 'date')).toBe('Around 26 Jan 2026');
  });

  it('writes midnight as 00', () => {
    expect(pipe.transform('2025-10-07T00:05:00')).toBe('7 Oct 2025, 00:05');
  });

  it('can leave out the time', () => {
    expect(pipe.transform('2025-10-07T15:30:00', 'date')).toBe('7 Oct 2025');
  });
});

describe('formatDateRange', () => {
  const range = (from: string, to: string) =>
    formatDateRange(new Date(`${from}T12:00:00`), new Date(`${to}T13:00:00`));

  it('also labels a trip known only by an approximate day', () => {
    const day = new Date('2026-01-26T12:00:00Z');
    const trip = { start: day, end: day, photos: [{ dateEstimated: true }] };
    expect(new DateRangePipe().transform(trip)).toBe('Around 26 Jan 2026');
  });

  it('says each part once', () => {
    expect(range('2023-08-04', '2023-08-04')).toBe('4 Aug 2023');
    expect(range('2023-09-02', '2023-09-16')).toBe('2–16 Sep 2023');
    expect(range('2023-08-30', '2023-09-02')).toBe('30 Aug – 2 Sep 2023');
    expect(range('2023-12-30', '2024-01-02')).toBe('30 Dec 2023 – 2 Jan 2024');
  });
});
