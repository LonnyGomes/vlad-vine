import { TestBed } from '@angular/core/testing';
import { AltitudeChart } from './altitude-chart';

describe('AltitudeChart', () => {
  it('should draw a chart', () => {
    const fixture = TestBed.createComponent(AltitudeChart);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.highcharts-root')).not.toBeNull();
  });
});
