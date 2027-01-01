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
    expect(page.querySelector<HTMLElement>('.canvas')!.inert).toBeTrue();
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

  it('skips the popup only while it is outside the map', async () => {
    const harness = await open('/map?place=IE');
    const observer = jasmine.createSpyObj('observer', ['observe', 'disconnect']);
    const create = spyOn(window, 'IntersectionObserver').and.returnValue(observer);
    const popup = document.createElement('div');
    harness.routeDebugElement!.componentInstance.watchPopup(popup);
    const [notify, options] = create.calls.mostRecent().args;
    expect(options?.root).toBe(harness.routeNativeElement!.querySelector('.canvas'));
    expect(observer.observe).toHaveBeenCalledWith(popup);
    for (const isIntersecting of [false, true]) {
      notify([{ isIntersecting } as IntersectionObserverEntry], observer);
      expect(popup.inert).toBe(!isIntersecting);
    }
    harness.fixture.destroy();
    expect(observer.disconnect).toHaveBeenCalled();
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

  describe('when its size changes', () => {
    /** The component with a stand-in for the Mapbox map, already loaded. */
    const openReady = async (url: string) => {
      const harness = await open(url);
      const component = harness.routeDebugElement!.componentInstance;
      component.map?.remove();
      const map = jasmine.createSpyObj('map', {
        cameraForBounds: { center: [0, 51], zoom: 11, pitch: 0, bearing: 0 },
        getLayer: undefined,
        getPitch: 0,
        getSource: undefined,
        getZoom: 11,
        isMoving: false,
        ...Object.fromEntries(
          ['easeTo', 'flyTo', 'remove', 'resize', 'setFog', 'setTerrain', 'triggerRepaint'].map(
            (name) => [name, undefined],
          ),
        ),
      });
      component.map = map;
      component.reducedMotion = { matches: false };
      component.openPopup = () => {};
      component.status.set('ready');
      harness.fixture.detectChanges();

      let height = 500;
      const resize = () => {
        harness.routeNativeElement!.style.height = `${(height -= 50)}px`;
        map.easeTo.calls.reset();
        map.flyTo.calls.reset();
        component.onResize();
      };
      return { component, map, resize };
    };

    it('centres the selected photo again', async () => {
      const { map, resize } = await openReady('/map?at=IMG_3196');
      const photo = TestBed.inject(Gallery).mapPhoto()!;
      resize();
      expect(map.resize).toHaveBeenCalled();
      expect(map.easeTo).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ center: [photo.longitude, photo.latitude], pitch: 65 }),
      );
    });

    it('does nothing when the size is the same', async () => {
      const { component, map, resize } = await openReady('/map?place=GB');
      resize();
      map.resize.calls.reset();
      map.easeTo.calls.reset();
      component.onResize();
      expect(map.resize).not.toHaveBeenCalled();
      expect(map.easeTo).not.toHaveBeenCalled();
    });

    it('continues a flight to the place that is now right', async () => {
      const { map, resize } = await openReady('/map?place=GB');
      map.isMoving.and.returnValue(true);
      resize();
      expect(map.flyTo).toHaveBeenCalledTimes(1);
      expect(map.easeTo).not.toHaveBeenCalled();
    });

    it('leaves the view alone once the visitor has moved it', async () => {
      const { component, map, resize } = await openReady('/map?place=GB');
      component.movedByHand = true;
      map.resize.calls.reset();
      resize();
      expect(map.resize).toHaveBeenCalled();
      expect(map.easeTo).not.toHaveBeenCalled();
      expect(map.flyTo).not.toHaveBeenCalled();
    });

    it('keeps the overview tilted in 3D, until there is something else to show', async () => {
      const { component, map, resize } = await openReady('/map?place=GB');
      const pitch = (move: jasmine.Spy) => move.calls.mostRecent().args[0].pitch;
      resize();
      expect(pitch(map.easeTo)).toBe(0);

      component.toggleTerrain();
      resize();
      expect(pitch(map.easeTo)).toBe(65);
      // The browser's bars cause several resizes in a row.
      map.isMoving.and.returnValue(true);
      resize();
      expect(pitch(map.flyTo)).toBe(65);

      component.showAll();
      expect(pitch(map.flyTo)).toBe(0);
    });
  });
});
