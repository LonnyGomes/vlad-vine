import { TestBed } from '@angular/core/testing';
import { ImageFeed } from '../services/image-feed';
import { CountryChart } from './country-chart';

describe('CountryChart', () => {
  it('should draw a row for every country, most photos first', () => {
    const fixture = TestBed.createComponent(CountryChart);
    fixture.detectChanges();
    const rows = fixture.componentInstance.rows();
    const counts = rows.map((row) => row.count);

    expect(rows.length).toBe(TestBed.inject(ImageFeed).stats().countries.length);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(fixture.nativeElement.querySelector('.highcharts-root')).not.toBeNull();
  });
});
