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

  it('dismisses the panel when focus moves outside the filters', () => {
    const outside = document.createElement('button');
    fixture.nativeElement.after(outside);
    try {
      fixture.nativeElement.querySelector('select').focus();
      expect(nav.filterOpen()).toBeTrue();
      outside.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(nav.filterOpen()).toBeFalse();
    } finally {
      outside.remove();
    }
  });

  it('stays open when Safari focuses the page around a tapped button', () => {
    fixture.nativeElement.parentElement.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(nav.filterOpen()).toBeTrue();
  });

  it('returns to the header when submitting search with a touch keyboard', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
    const trigger = document.createElement('button');
    trigger.id = 'filter-button';
    fixture.nativeElement.before(trigger);
    try {
      fixture.nativeElement.querySelector('input').focus();
      fixture.nativeElement.querySelector('form').requestSubmit();
      expect(nav.filterOpen()).toBeFalse();
      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });

  it('does not stay open for the next page', () => {
    fixture.destroy();
    expect(nav.filterOpen()).toBeFalse();
  });
});
