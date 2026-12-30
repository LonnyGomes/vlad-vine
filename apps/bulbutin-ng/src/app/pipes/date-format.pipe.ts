import { Pipe, PipeTransform } from '@angular/core';

/**
 * Formats a date string to "7 Oct 2025, 15:30" format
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

    const day = date.getDate();
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const year = date.getFullYear();
    const time = date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });

    return `${day} ${month} ${year}, ${time}`;
  }
}
