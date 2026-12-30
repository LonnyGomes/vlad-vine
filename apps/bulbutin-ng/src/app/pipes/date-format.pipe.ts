import { Pipe, PipeTransform } from '@angular/core';
import type { Photo } from '../services/photo';

type DateStyle = 'full' | 'date';

function approximateDay(date: Date): string {
  const day = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return `Around ${day}`;
}

const parts = (date: Date) => ({
  day: date.getDate(),
  month: date.toLocaleDateString('en-US', { month: 'short' }),
  year: date.getFullYear(),
});

/**
 * Formats a date as "7 Oct 2025, 15:30", or as "7 Oct 2025" with the `date` style.
 *
 * @example
 * {{ timestamp | dateFormat }}
 * {{ timestamp | dateFormat: 'date' }}
 */
@Pipe({
  name: 'dateFormat',
})
export class DateFormatPipe implements PipeTransform {
  transform(
    value: string | Date | Pick<Photo, 'timestamp' | 'dateEstimated'>,
    style: DateStyle = 'full',
  ): string {
    // Estimated calendar days have no known capture time or viewer timezone.
    if (typeof value === 'object' && 'timestamp' in value) {
      if (value.dateEstimated) return approximateDay(value.timestamp);
      value = value.timestamp;
    }
    const date = new Date(value);
    const { day, month, year } = parts(date);
    if (style === 'date') return `${day} ${month} ${year}`;

    const time = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    return `${day} ${month} ${year}, ${time}`;
  }
}

/** The shortest clear form of a range: "2–16 Sep 2023", "30 Aug – 2 Sep 2023", "4 Aug 2023". */
export function formatDateRange(start: Date, end: Date): string {
  const from = parts(start);
  const to = parts(end);
  const last = `${to.day} ${to.month} ${to.year}`;
  if (from.year !== to.year) return `${from.day} ${from.month} ${from.year} – ${last}`;
  if (from.month !== to.month) return `${from.day} ${from.month} – ${last}`;
  return from.day === to.day ? last : `${from.day}–${last}`;
}

@Pipe({ name: 'dateRange' })
export class DateRangePipe implements PipeTransform {
  transform(range: { start: Date; end: Date; photos?: Pick<Photo, 'dateEstimated'>[] }): string {
    if (range.start.getTime() === range.end.getTime() && range.photos?.[0]?.dateEstimated) {
      return approximateDay(range.start);
    }
    return formatDateRange(range.start, range.end);
  }
}
