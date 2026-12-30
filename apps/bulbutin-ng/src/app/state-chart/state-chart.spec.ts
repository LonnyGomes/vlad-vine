import { TestBed } from '@angular/core/testing';
import { ImageFeed } from '../services/image-feed';
import { StateChart } from './state-chart';

describe('StateChart', () => {
  it('should draw a row for every state, most photos first', () => {
    const fixture = TestBed.createComponent(StateChart);
    fixture.detectChanges();
    const rows = fixture.componentInstance.rows();
    const counts = rows.map((row) => row.count);

    expect(rows.length).toBe(TestBed.inject(ImageFeed).stats().states.length);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(fixture.nativeElement.querySelector('.highcharts-root')).not.toBeNull();
  });
});
