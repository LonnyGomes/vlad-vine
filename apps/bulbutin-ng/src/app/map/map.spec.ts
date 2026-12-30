import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import mapboxgl from 'mapbox-gl';

import { environment } from '../../environments/environment';
import { Gallery } from '../services/gallery';
import { Navigation } from '../services/navigation';
import { Map } from './map';

describe('Map', () => {
  // Whether or not this browser has WebGL, no test should reach Mapbox.
  const token = environment.mapboxAccessToken;
  beforeEach(() => {
    environment.mapboxAccessToken = '';
    spyOn(window, 'fetch').and.rejectWith(new Error('offline'));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'map', component: Map },
          { path: 'feed', component: Map },
        ]),
      ],
    });
  });
  afterEach(() => {
    environment.mapboxAccessToken = token;
    mapboxgl.accessToken = null;
  });

  const open = async (url: string) => {
    const harness = await RouterTestingHarness.create(url);
    return harness;
  };

  it('offers the photos when the map cannot load', async () => {
    const { fixture } = await open('/map?place=FR');
    const page = fixture.nativeElement as HTMLElement;
    for (let i = 0; i < 40 && !page.querySelector('.cover .btn'); i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      fixture.detectChanges();
    }
    const link = page.querySelector<HTMLAnchorElement>('.cover a')!;
    expect(link.getAttribute('href')).toBe('/feed?place=FR');
  });

  it('lists the photos in scope and marks the selected one', async () => {
    const { fixture } = await open('/map?place=IE');
    const page = fixture.nativeElement as HTMLElement;
    const items = page.querySelectorAll<HTMLButtonElement>('.list li button');
    const gallery = TestBed.inject(Gallery);
    expect(items.length).toBe(gallery.photos().length);

    items[1].click();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(gallery.mapPhoto()).toBe(gallery.photos()[1]);
    expect(items[1].getAttribute('aria-current')).toBe('true');
  });

  it('animates every move, however far', async () => {
    const { routeDebugElement } = await open('/map');
    const view = { center: [139.7, 35.7], zoom: 14 };
    const fakeMap = jasmine.createSpyObj('map', ['flyTo', 'easeTo', 'remove']);
    const component = routeDebugElement!.componentInstance;
    component.map = fakeMap;
    component.reducedMotion = { matches: false };
    component.moveTo(view);
    // Any duration limit would make Mapbox jump instead of fly.
    expect(fakeMap.flyTo).toHaveBeenCalledOnceWith(view);

    component.reducedMotion = { matches: true };
    component.moveTo(view);
    expect(fakeMap.easeTo).toHaveBeenCalledOnceWith({ ...view, duration: 0 });
  });

  it('opens the photo shelf, and keeps it open for the next visit', async () => {
    const { fixture } = await open('/map?place=IE');
    const shelf = fixture.nativeElement.querySelector('.shelf') as HTMLButtonElement;
    expect(shelf.textContent).toContain('Ireland: 3 photos');
    expect(shelf.getAttribute('aria-expanded')).toBe('false');
    shelf.click();
    fixture.detectChanges();
    expect(shelf.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.list').classList).toContain('open');
    fixture.destroy();
    expect(TestBed.inject(Navigation).shelfOpen()).toBeTrue();
  });

  it('closes the filters after a choice, a tap elsewhere or Escape', async () => {
    const { fixture } = await open('/map');
    const nav = TestBed.inject(Navigation);
    const place = fixture.nativeElement.querySelector('#filters select') as HTMLSelectElement;
    const closes = (action: () => void) => {
      nav.filterOpen.set(true);
      action();
      return !nav.filterOpen();
    };
    const tap = () => new Event('pointerdown', { bubbles: true });
    expect(closes(() => place.dispatchEvent(tap()))).toBeFalse();
    expect(closes(() => document.body.dispatchEvent(tap()))).toBeTrue();
    expect(
      closes(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))),
    ).toBeTrue();
    expect(closes(() => place.dispatchEvent(new Event('change')))).toBeTrue();
  });
});
