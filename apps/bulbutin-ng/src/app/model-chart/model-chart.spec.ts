import { TestBed } from '@angular/core/testing';
import { ImageFeed } from '../services/image-feed';
import { ModelChart } from './model-chart';

describe('ModelChart', () => {
  it('should draw a row for every camera model, most photos first', () => {
    const fixture = TestBed.createComponent(ModelChart);
    fixture.detectChanges();
    const rows = fixture.componentInstance.rows();
    const counts = rows.map((row) => row.count);

    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(
      TestBed.inject(ImageFeed).images().length,
    );
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(fixture.nativeElement.querySelector('.highcharts-root')).not.toBeNull();
  });
});
