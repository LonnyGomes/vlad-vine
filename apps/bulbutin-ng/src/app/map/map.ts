import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import mapboxgl from 'mapbox-gl';
import { genGeoJSONPoints, genGeoJSONRoute } from 'parse-photos/shared';
import { ImageResult } from 'parse-photos/types';
import { environment } from '../../environments/environment';
import { getCSSColor } from '../../utils/getCSSColor';
import { FilterBar } from '../filter-bar/filter-bar';
import { Icon } from '../icon/icon';
import { DateFormatPipe, DateRangePipe } from '../pipes/date-format.pipe';
import { Gallery } from '../services/gallery';
import { ImageFeed } from '../services/image-feed';
import { Navigation } from '../services/navigation';
import { Photo, plural } from '../services/photo';
import { neighbours, preloadThumbnails } from '../services/photo-loader';
import { photosBounds } from './bounds';

const PHOTO_ZOOM = 14;
const TERRAIN_ZOOM = 9;
/** Room at the foot of the map for the step buttons and half a point. */
const STEPS_HEIGHT = 98;
const NO_PADDING = { top: 0, right: 0, bottom: 0, left: 0 };
const POINTS = 'photos';
const ROUTE = 'route';

@Component({
  selector: 'app-map',
  imports: [DateFormatPipe, DateRangePipe, FilterBar, Icon, RouterLink],
  templateUrl: './map.html',
  styleUrls: ['./map.scss', './mapbox.scss'],
})
export class Map implements OnDestroy {
  protected gallery = inject(Gallery);
  protected nav = inject(Navigation);
  private feed = inject(ImageFeed);
  private mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private list = viewChild.required<ElementRef<HTMLElement>>('list');
  private map?: mapboxgl.Map;
  private popup?: mapboxgl.Popup;
  private popupVisibility?: IntersectionObserver;
  private popupKey?: string;
  /** The visitor dragged or zoomed, so the map leaves the view to them. */
  private movedByHand = false;
  private size = '';
  /** Turning on 3D tilts the overview, and a resize must not flatten it again. */
  private overviewPitch = 0;
  private styleFog?: mapboxgl.FogSpecification | null;
  private darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  protected status = signal<'loading' | 'ready' | 'failed'>('loading');
  protected terrainEnabled = signal(false);
  private zoom = signal(0);
  protected terrainHint = computed(() => this.terrainEnabled() && this.zoom() < TERRAIN_ZOOM);

  protected count = (n: number) => plural(n, 'photo');
  protected summary = computed(() => {
    const photos = this.count(this.gallery.photos().length);
    return this.gallery.filtered() ? `${this.gallery.description()}: ${photos}` : photos;
  });

  constructor() {
    afterRenderEffect((onCleanup) => {
      if (!this.map && this.status() === 'loading') this.start();
      const resize = new ResizeObserver(() => this.onResize());
      resize.observe(this.mapContainer().nativeElement);
      onCleanup(() => resize.disconnect());
    });

    // Follow the filter and the selection, both of which live in the address.
    effect(() => {
      this.gallery.photos();
      if (this.status() !== 'ready') return;
      this.updateData();
      if (!this.gallery.mapPhoto()) this.showAll();
    });
    effect(() => {
      const photo = this.gallery.mapPhoto();
      if (this.status() !== 'ready') return;
      this.updateColors();
      if (!photo) return this.closePopup();
      this.goTo(photo);
      preloadThumbnails(neighbours(this.gallery.photos(), this.gallery.mapIndex(), [1, -1, 2]));
    });
    afterRenderEffect(() => {
      this.nav.shelfOpen();
      if (this.gallery.mapPhoto()) this.scrollListToSelection();
    });

    this.darkModeQuery.addEventListener('change', this.onColorSchemeChange);
  }

  start() {
    this.map?.remove();
    this.map = undefined;
    this.status.set('loading');

    try {
      mapboxgl.accessToken = environment.mapboxAccessToken;
      this.map = new mapboxgl.Map({
        container: this.mapContainer().nativeElement,
        style: this.mapStyle(),
        ...this.globeView(),
        attributionControl: false,
        trackResize: false, // see `onResize`
      });
    } catch {
      // No WebGL or no access token
      this.status.set('failed');
      return;
    }

    this.map
      .addControl(new mapboxgl.NavigationControl(), 'top-right')
      .addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');

    // `style.load` also fires after a colour scheme change, which drops all added layers.
    this.map.on('style.load', () => {
      this.styleFog = this.map!.getFog();
      this.addLayers();
      if (this.terrainEnabled()) this.addTerrain();
      this.status.set('ready');
    });
    this.map.on('error', () => {
      if (this.status() === 'loading') this.status.set('failed');
    });
    this.map.on('movestart', (event) => {
      if ((event as { originalEvent?: Event }).originalEvent) this.movedByHand = true;
    });
    this.map.on('zoomend', () => this.zoom.set(this.map!.getZoom()));
    this.map.on('click', `${POINTS}-touch`, (event) => this.onPointClick(event));
    this.map.on('mouseenter', `${POINTS}-touch`, () => this.setCursor('pointer'));
    this.map.on('mouseleave', `${POINTS}-touch`, () => this.setCursor(''));
  }

  /** The shelf, the filters, a turned phone and the browser's own bars all change the map's size. */
  private onResize() {
    const { clientWidth, clientHeight } = this.mapContainer().nativeElement;
    const size = `${clientWidth}x${clientHeight}`;
    if (!this.map || size === this.size) return;
    this.size = size;
    this.map.resize();
    this.map.triggerRepaint();
    if (this.status() !== 'ready') return;
    if (this.movedByHand) return;
    const photo = this.gallery.mapPhoto();
    const view = photo ? this.photoView(photo) : this.overview();
    if (this.map.isMoving()) this.moveTo(view);
    else this.map.easeTo({ ...view, duration: this.reducedMotion.matches ? 0 : 250 });
  }

  protected select(photo: Photo) {
    if (photo !== this.gallery.mapPhoto()) this.gallery.selectOnMap(photo);
    else if (this.status() === 'ready') this.goTo(photo);
  }

  /** Photos taken in one spot stack up, so another tap on the stack moves to the next one. */
  private onPointClick(event: mapboxgl.MapMouseEvent) {
    const distance = (photo: Photo) => {
      const point = this.map!.project([photo.longitude, photo.latitude]);
      return Math.hypot(point.x - event.point.x, point.y - event.point.y);
    };
    const ids = new Set((event.features ?? []).map((feature) => feature.properties?.['id']));
    const candidates = this.gallery.photos().filter((photo) => ids.has(photo.id));
    if (!candidates.length) return;
    const nearest = Math.min(...candidates.map(distance));
    const stack = candidates.filter((photo) => distance(photo) <= nearest + 8);
    const index = stack.indexOf(this.gallery.mapPhoto()!);
    this.select(stack[(index + 1) % stack.length]);
  }

  private setCursor(cursor: string) {
    this.map!.getCanvas().style.cursor = cursor;
  }

  private mapStyle() {
    return this.darkModeQuery.matches ? this.feed.mbStyleDark : this.feed.mbStyleLight;
  }

  private onColorSchemeChange = () => this.map?.setStyle(this.mapStyle());

  /** The whole globe, as large as the map area allows. At zoom 0 it is about 205px across. */
  private globeView() {
    const { clientWidth, clientHeight } = this.mapContainer().nativeElement;
    // The step buttons cover the foot of the map.
    const size = Math.max(180, Math.min(clientWidth * 0.86, clientHeight - 110));
    return {
      center: [-55, 35] as [number, number], // where most of the photos are
      zoom: Math.log2(size / 205),
      pitch: 0,
      bearing: 0,
      padding: { ...NO_PADDING, bottom: 56 },
    };
  }

  private showAll() {
    this.overviewPitch = 0;
    this.moveTo(this.overview());
  }

  /** Every photo in scope, or the globe. */
  private overview(): mapboxgl.EasingOptions {
    const bounds = this.gallery.filtered() ? photosBounds(this.gallery.photos()) : undefined;
    const { clientWidth, clientHeight } = this.mapContainer().nativeElement;
    const camera = bounds
      ? this.map!.cameraForBounds(bounds, {
          padding: Math.min(clientWidth, clientHeight) * 0.18,
          maxZoom: 11,
          pitch: 0,
          bearing: 0,
        })
      : undefined;
    return {
      ...(camera ? { padding: NO_PADDING, bearing: 0, ...camera } : this.globeView()),
      pitch: this.overviewPitch,
    };
  }

  private goTo(photo: Photo) {
    this.openPopup(photo);
    this.moveTo(this.photoView(photo));
  }

  private photoView(photo: Photo): mapboxgl.EasingOptions {
    const height = this.popup?.getElement()?.offsetHeight ?? 0;
    const { clientWidth, clientHeight } = this.mapContainer().nativeElement;
    // Here the popup reaches up between the terrain switch and the narrower zoom buttons.
    const left = clientHeight <= 500 && clientWidth <= 436 ? 54 : 0;
    return {
      center: [photo.longitude, photo.latitude],
      zoom: PHOTO_ZOOM,
      pitch: 65,
      bearing: 0,
      // Centre the point together with the popup standing on it, but above the step buttons.
      padding: { ...NO_PADDING, left, top: Math.min(height, clientHeight - 2 * STEPS_HEIGHT) },
    };
  }

  private moveTo(view: mapboxgl.EasingOptions) {
    this.movedByHand = false;
    if (this.reducedMotion.matches) this.map!.easeTo({ ...view, duration: 0 });
    // Do not add `maxDuration`: Mapbox skips the animation of any flight that would take longer.
    else this.map!.flyTo(view);
  }

  private updateData() {
    const photos = this.gallery.photos() as unknown as ImageResult[];
    const { trip, ...others } = this.gallery.filter();
    // A line between hand-picked photos would show journeys that never happened, so only a trip
    // narrows the route. Other filters keep all of it, faintly.
    const narrowed = !!trip && !Object.keys(others).length;
    const routePhotos = narrowed ? photos : (this.feed.images as unknown as ImageResult[]);

    this.source(POINTS)?.setData(genGeoJSONPoints(photos));
    this.source(ROUTE)?.setData(genGeoJSONRoute(routePhotos));
    if (this.map!.getLayer(ROUTE)) {
      const faint = this.gallery.filtered() && !narrowed;
      this.map!.setPaintProperty(ROUTE, 'line-opacity', faint ? 0.25 : 0.8);
    }
  }

  private source = (id: string) => this.map!.getSource(id) as mapboxgl.GeoJSONSource | undefined;

  private addLayers() {
    const map = this.map!;
    const color = getCSSColor('--primary-color');
    const empty = genGeoJSONPoints([]);

    map.addSource('mapbox-dem', {
      type: 'raster-dem',
      url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
      tileSize: 512,
      maxzoom: 14,
    });
    map.addSource(ROUTE, { type: 'geojson', data: empty });
    map.addSource(POINTS, { type: 'geojson', data: empty });

    map.addLayer({
      id: ROUTE,
      type: 'line',
      source: ROUTE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': color,
        'line-width': 3,
        'line-opacity': 0.8,
        'line-emissive-strength': 1,
        'line-dasharray': [2, 2],
      },
    });
    map.addLayer({
      id: POINTS,
      type: 'circle',
      source: POINTS,
      paint: {
        'circle-radius': 8,
        'circle-stroke-width': 3,
        'circle-emissive-strength': 1,
      },
    });
    // Invisible and finger-sized
    map.addLayer({
      id: `${POINTS}-touch`,
      type: 'circle',
      source: POINTS,
      paint: { 'circle-radius': 22, 'circle-opacity': 0 },
    });
    this.updateData();
    this.updateColors();
  }

  private updateColors() {
    if (!this.map?.getLayer(POINTS)) return;
    const color = getCSSColor('--primary-color');
    const ring = '#ffffff';
    const selected = ['==', ['get', 'id'], this.gallery.mapPhoto()?.id ?? -1];
    const choose = (yes: unknown, no: unknown) =>
      ['case', selected, yes, no] as mapboxgl.ExpressionSpecification;
    this.map.setPaintProperty(POINTS, 'circle-color', choose(ring, color));
    this.map.setPaintProperty(POINTS, 'circle-stroke-color', choose('#1f618d', ring));
    this.map.setPaintProperty(POINTS, 'circle-radius', choose(10, 8));
    this.map.setPaintProperty(POINTS, 'circle-stroke-width', choose(6, 3));
  }

  /** Opens or moves the popup. */
  private openPopup(photo: Photo) {
    const isNew = !this.popup;
    if (!this.popup) {
      this.popup = new mapboxgl.Popup({
        maxWidth: 'none',
        closeOnClick: false, // Keep popup open when navigating
        focusAfterOpen: false, // Focus stays on the control that chose the photo
        anchor: 'bottom',
        offset: 14,
      });
      this.popup.on('close', () => {
        this.popupVisibility?.disconnect();
        this.popup = undefined;
        const closedByVisitor = this.popupKey && this.popupKey === this.gallery.mapPhoto()?.key;
        if (closedByVisitor) {
          this.gallery.selectOnMap(null);
          // The keyboard's Close button has just been removed with the popup.
          if (document.activeElement === document.body) {
            this.map?.getCanvas().focus({ preventScroll: true });
          }
        }
      });
    }
    this.popupKey = photo.key;
    this.popup.setLngLat([photo.longitude, photo.latitude]).setDOMContent(this.popupContent(photo));
    // Adding it again would close it first.
    if (isNew) {
      this.popup.addTo(this.map!);
      const element = this.popup.getElement();
      if (element) this.watchPopup(element);
    }
  }

  /** Panning clips the popup. Skip its buttons until it re-enters the map. */
  private watchPopup(element: HTMLElement) {
    this.popupVisibility = new IntersectionObserver(
      ([entry]) => {
        element.inert = !entry.isIntersecting;
      },
      { root: this.mapContainer().nativeElement },
    );
    this.popupVisibility.observe(element);
  }

  private closePopup() {
    this.popupKey = undefined;
    this.popup?.remove();
  }

  private popupContent(photo: Photo): HTMLElement {
    const element = (tag: string, className: string, text = '') => {
      const node = document.createElement(tag);
      node.className = className;
      node.textContent = text;
      return node;
    };
    const image = document.createElement('img');
    image.src = photo.imageThumb;
    image.alt = photo.description;

    const date = new DateFormatPipe().transform(photo, 'date');
    const altitude = photo.altitude && `${Math.round(photo.altitude).toLocaleString('en-US')} ft`;
    const text = element('span', 'popup-text');
    text.append(
      element('strong', '', photo.place),
      element('span', '', altitude ? `${date} · ${altitude}` : date),
      element('span', 'popup-open', 'Open photo'),
    );

    if (photo.locationSource) {
      const label =
        photo.locationSource === 'estimated' ? 'Estimated location' : 'Approximate location';
      text.insertBefore(element('span', '', label), text.lastChild);
    }

    const button = element('button', 'popup') as HTMLButtonElement;
    button.type = 'button';
    button.append(image, text);
    button.addEventListener('click', () => this.gallery.open(photo));
    return button;
  }

  /** Scrolls only the list, so the page around it never moves. */
  private scrollListToSelection() {
    const list = this.list().nativeElement;
    const item = list.querySelector<HTMLElement>('[aria-current]');
    // On short screens the whole panel scrolls instead of the list.
    const scroller = getComputedStyle(list).overflowY === 'visible' ? list.parentElement! : list;
    if (!item) return;
    const outer = scroller.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    if (inner.top < outer.top || inner.bottom > outer.bottom) {
      scroller.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2;
    }
    if (inner.left < outer.left || inner.right > outer.right) {
      scroller.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
    }
  }

  protected toggleTerrain() {
    if (!this.map) return;
    this.terrainEnabled.update((enabled) => !enabled);
    if (!this.terrainEnabled()) {
      this.map.setTerrain(null);
      this.map.setFog(this.styleFog ?? null);
      return;
    }
    this.addTerrain();
    this.zoom.set(this.map.getZoom());
    // Hills are invisible from straight above.
    if (this.map.getZoom() >= TERRAIN_ZOOM && this.map.getPitch() < 40) {
      this.overviewPitch = 65;
      this.map.easeTo({ pitch: 65, duration: this.reducedMotion.matches ? 0 : 800 });
    }
  }

  private addTerrain() {
    this.map!.setTerrain({
      source: 'mapbox-dem',
      exaggeration: 1.5, // Makes elevation changes more visible (1.0 = realistic)
    });
    const dark = this.darkModeQuery.matches;
    this.map!.setFog({
      range: [0.5, 10], // Fog starts at 0.5 and fully covers by distance 10
      color: dark ? 'rgba(32, 40, 48, 0.6)' : 'rgba(255, 255, 255, 0.5)',
      'horizon-blend': 0.05, // Blend between sky and fog (0-1, lower = less blend)
      'high-color': dark ? '#24313c' : '#a8c8e0',
      'space-color': dark ? '#12171c' : '#d4e4f0',
      'star-intensity': 0,
    });
  }

  ngOnDestroy() {
    this.popupVisibility?.disconnect();
    this.darkModeQuery.removeEventListener('change', this.onColorSchemeChange);
    this.popupKey = undefined;
    this.map?.remove();
  }
}
