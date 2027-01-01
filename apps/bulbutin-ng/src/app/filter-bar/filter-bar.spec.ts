import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Navigation } from '../services/navigation';
import { FilterBar } from './filter-bar';

describe('FilterBar', () => {
  let fixture: ComponentFixture<FilterBar>;
  let nav: Navigation;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [FilterBar], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(FilterBar);
    fixture.nativeElement.id = 'filters';
    fixture.detectChanges();
    nav = TestBed.inject(Navigation);
    nav.filterOpen.set(true);
  });

  const press = (target: EventTarget) =>
    target.dispatchEvent(new Event('pointerdown', { bubbles: true }));

  it('stays open while someone uses it, and closes with a tap anywhere else', () => {
    press(fixture.nativeElement.querySelector('select'));
    expect(nav.filterOpen()).toBeTrue();
    press(document.body);
    expect(nav.filterOpen()).toBeFalse();
  });

  it('closes with Escape', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(nav.filterOpen()).toBeFalse();
  });

  it('does not stay open for the next page', () => {
    fixture.destroy();
    expect(nav.filterOpen()).toBeFalse();
  });
});
