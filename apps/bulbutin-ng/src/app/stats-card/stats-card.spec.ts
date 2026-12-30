import { TestBed } from '@angular/core/testing';
import { StatsCard } from './stats-card';

describe('StatsCard', () => {
  it('should show the title and a grouped number', () => {
    const fixture = TestBed.createComponent(StatsCard);
    fixture.componentRef.setInput('title', 'Total miles traveled');
    fixture.componentRef.setInput('value', 74535);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2').textContent).toBe('Total miles traveled');
    expect(fixture.nativeElement.querySelector('p').textContent).toBe('74,535');
  });
});
