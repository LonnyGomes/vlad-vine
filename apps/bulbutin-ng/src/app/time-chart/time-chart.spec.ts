import { TestBed } from '@angular/core/testing';
import { ImageFeed } from '../services/image-feed';
import { TimeChart } from './time-chart';

describe('TimeChart', () => {
  it('should place every photo in a day and hour', () => {
    const fixture = TestBed.createComponent(TimeChart);
    fixture.detectChanges();
    const cells = fixture.componentInstance.cells();
    expect(cells.reduce((sum, [, , count]) => sum + count, 0)).toBe(
      TestBed.inject(ImageFeed).images().length,
    );
    expect(cells.every(([day, hour]) => day < 7 && hour < 24)).toBeTrue();
  });
});
