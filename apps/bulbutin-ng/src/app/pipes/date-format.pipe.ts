import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formats a date as "7 Oct 2025, 15:30"
 *
 * @example
 * {{ timestamp | dateFormat }}
 */
@Pipe({
  name: 'dateFormat',
})
export class DateFormatPipe implements PipeTransform {
  transform(value: string | Date): string {
    const date = new Date(value);
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const time = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });

    return `${date.getDate()} ${month} ${date.getFullYear()}, ${time}`;
  }
}
