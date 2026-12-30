import {
  Component,
  ElementRef,
  Injector,
  NgZone,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import mapboxgl from 'mapbox-gl';
import type { LineString, Point } from 'geojson';
import { ImageResult } from 'parse-photos';
import { environment } from '../../environments/environment';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { ImageFeed } from '../services/image-feed';
import { PlaceColour, colourOf, placeOf, spotOf } from '../services/journey';
import { letterSign, portraitCrop } from '../services/layout';
import { getCSSColor } from '../../utils/getCSSColor';
import { prefersReducedMotion } from '../../utils/reducedMotion';
import { buildMapStyle, routeLegs } from './map-style';

const OVERVIEW_CENTRE: [number, number] = [-50, 32];
const CLOSE_ZOOM = 12;

@Component({
  selector: 'app-map',
  imports: [DateFormatPipe, DecimalPipe],
  templateUrl: './map.html',
  styleUrl: './map.scss',
})
export class Map implements OnInit, OnDestroy {
  private imgFeed = inject(ImageFeed);
  private zone = inject(NgZone);
  private mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private map?: mapboxgl.Map;
  private marker?: mapboxgl.Marker;
  private darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  private onColourScheme = () => this.map?.setStyle(this.style());
  private windowWidth = signal(window.innerWidth);
  private onResize = () => {
    const turned = this.windowWidth() !== window.innerWidth;
    this.windowWidth.set(window.innerWidth);
    if (this.image()) {
      if (turned) this.updateMapSelection();
    } else if (this.map) {
      this.map.resize();
      this.map.jumpTo({ ...this.overview(), padding: this.padding(false) });
    }
  };

  readonly status = signal<'loading' | 'ready' | 'failed'>('loading');
  readonly terrainEnabled = signal(false);

  readonly image = this.imgFeed.current;
  readonly imageIsSelected = computed(() => !!this.image());
  readonly position = computed(() => this.imgFeed.mapIndex() + 1);
  readonly total = computed(() => this.imgFeed.images().length);
  readonly place = computed(() => {
    const image = this.image();
    return image ? placeOf(image) : { title: '', region: '', flag: '', full: '' };
  });
  readonly colour = computed(() => {
    const image = this.image();
    return (image && this.imgFeed.stopOf(image)?.colour) ?? colourOf([]);
  });
  readonly sign = computed(() => {
    const width = this.windowWidth();
    const board = width >= 1000 ? 344 : width >= 700 ? 270 : width - 32;
    return letterSign(this.place().title, board, width >= 1000 ? 60 : 38, 2);
  });

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      this.image();
      // The card changes height with each photo, so measure the map after it has been drawn
      afterNextRender(() => this.updateMapSelection(), { injector });
      untracked(() => this.precacheNextThumbnails());
    });
  }

  ngOnInit() {
    this.darkModeQuery.addEventListener('change', this.onColourScheme);
    window.addEventListener('resize', this.onResize);
    this.start();
  }

  ngOnDestroy() {
    this.darkModeQuery.removeEventListener('change', this.onColourScheme);
    window.removeEventListener('resize', this.onResize);
    this.map?.remove();
  }

  retry() {
    this.marker?.remove();
    this.marker = undefined;
    this.map?.remove();
    this.map = undefined;
    this.start();
  }

  next() {
    this.imgFeed.nextMapIndex();
  }

  prev() {
    this.imgFeed.prevMapIndex();
  }

  open() {
    const image = this.image();
    if (image) this.imgFeed.openModal(image.id);
  }

  /** Lets go of the photo and pulls back until the whole globe is in view. */
  showAll() {
    this.imgFeed.clearSelection();
    this.move({ ...this.overview(), pitch: 0, bearing: 0, padding: this.padding(false) });
  }

  zoom(step: number) {
    this.map?.zoomTo(this.map.getZoom() + step, {
      duration: prefersReducedMotion() ? 0 : 300,
    });
  }

  toggleTerrain() {
    if (!this.map) return;
    const enabled = !this.terrainEnabled();
    this.terrainEnabled.set(enabled);
    this.map.setTerrain(enabled ? { source: 'dem', exaggeration: 1.5 } : null);
    this.map.setFog({ ...this.map.getFog(), range: enabled ? [1, 11] : [10, 20] });
    for (const layer of ['hills', 'contours']) {
      this.map.setLayoutProperty(layer, 'visibility', enabled ? 'visible' : 'none');
    }
    if (this.imageIsSelected()) this.updateMapSelection();
  }

  private start() {
    if (!environment.mapboxAccessToken) {
      this.status.set('failed');
      return;
    }
    this.status.set('loading');
    mapboxgl.accessToken = environment.mapboxAccessToken;

    try {
      this.map = new mapboxgl.Map({
        container: this.mapContainer().nativeElement,
        style: this.style(),
        ...this.overview(),
        attributionControl: false,
        // The card takes the bottom left corner on wide screens
        logoPosition: this.windowWidth() < 700 ? 'bottom-left' : 'top-left',
      });
    } catch {
      // No WebGL
      this.status.set('failed');
      return;
    }

    const map = this.map;
    map.setPadding(this.padding(false));
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
    map.on('load', () => {
      // Mapbox also reports a load when the world itself could not be fetched
      if (this.status() === 'failed') return;
      this.status.set('ready');
      this.updateMapSelection();
    });
    map.on('error', (event) => {
      const { sourceId, tile } = event as unknown as { sourceId?: string; tile?: unknown };
      const world = sourceId === 'streets' && !tile;
      const code = (event.error as { status?: number } | undefined)?.status;
      if (this.status() === 'loading' && (code === 401 || code === 403 || world)) {
        this.zone.run(() => this.status.set('failed'));
      }
    });
    map.on('click', (event) => this.pick(event.point));
    map.on('mousemove', (event) => {
      map.getCanvas().style.cursor = this.dotsNear(event.point, 4).length ? 'pointer' : '';
    });
  }

  private style() {
    const countryPhotos: Record<string, ImageResult[]> = {};
    for (const image of this.imgFeed.images()) {
      if (image.countryCode !== 'XX') (countryPhotos[image.countryCode] ??= []).push(image);
    }
    const countries = new globalThis.Map<string, PlaceColour>(
      Object.entries(countryPhotos).map(([code, images]) => [code, colourOf(images)]),
    );
    const route = this.imgFeed.imageRoute().geometry as LineString;
    return buildMapStyle(
      {
        dark: this.darkModeQuery.matches,
        blue: getCSSColor('--primary-color'),
        onBlue: getCSSColor('--on-primary'),
        page: getCSSColor('--page'),
        ink: getCSSColor('--ink'),
      },
      { points: this.imgFeed.imagePoints(), route: routeLegs(route.coordinates), countries },
      this.terrainEnabled(),
    );
  }

  /** The zoom at which the globe just fits the container. */
  private overview() {
    const { clientWidth, clientHeight } = this.mapContainer().nativeElement;
    const { top, left, bottom } = this.padding(false);
    const size = Math.max(180, Math.min(clientWidth - left, clientHeight - top - bottom)) * 0.78;
    return { center: OVERVIEW_CENTRE, zoom: Math.log2((size * Math.PI) / 512) };
  }

  /** Keeps the selected spot clear of the card and leaves headroom for the portrait. */
  private padding(selected: boolean) {
    const { clientWidth, clientHeight } = this.mapContainer().nativeElement;
    const overlaid = this.windowWidth() >= 700;
    const tall = clientHeight > clientWidth;
    return {
      // Clear of the tools when the whole globe is showing, or room for the portrait
      top: selected ? Math.min(150, clientHeight * 0.42) : 48,
      right: 0,
      bottom: overlaid && tall ? 260 : 0,
      left: overlaid && !tall ? Math.min(400, clientWidth * 0.44) : 0,
    };
  }

  private move(camera: mapboxgl.CameraOptions & { padding?: mapboxgl.PaddingOptions }) {
    if (!this.map || this.status() !== 'ready') return;
    if (prefersReducedMotion()) this.map.jumpTo(camera);
    else this.map.flyTo({ ...camera, maxDuration: 4500 });
  }

  private updateMapSelection() {
    if (!this.map || this.status() !== 'ready') return;
    const image = this.image();
    this.marker?.remove();
    this.marker = undefined;
    this.map.resize();
    if (!image) return;

    this.marker = new mapboxgl.Marker({ element: this.portrait(image), anchor: 'bottom' })
      .setLngLat([image.longitude, image.latitude])
      .addTo(this.map);
    this.move({
      center: [image.longitude, image.latitude],
      zoom: CLOSE_ZOOM,
      pitch: this.terrainEnabled() ? 65 : 0,
      bearing: 0,
      padding: this.padding(true),
    });
  }

  /** The popup: the dot opened up to show his face. Opens the photo. */
  private portrait(image: ImageResult): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'him-marker';
    button.setAttribute('aria-label', `Open photo: ${placeOf(image).full}`);
    const face = document.createElement('span');
    const crop = portraitCrop(spotOf(image), 0.3, 3);
    face.style.backgroundImage = `url("${image.imageThumb}")`;
    face.style.backgroundSize = crop.size;
    face.style.backgroundPosition = crop.position;
    button.append(face);
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.zone.run(() => this.imgFeed.openModal(image.id));
    });
    return button;
  }

  private dotsNear(point: mapboxgl.Point, reach: number) {
    if (!this.map?.getLayer('dots')) return [];
    return this.map.queryRenderedFeatures(
      [
        [point.x - reach, point.y - reach],
        [point.x + reach, point.y + reach],
      ],
      { layers: ['dots'] },
    );
  }

  /** Selects the dot under the finger, with enough slack for a 44 px target. */
  private pick(point: mapboxgl.Point) {
    const map = this.map;
    if (!map) return;
    const distance = (feature: { geometry: unknown }) => {
      const at = map.project((feature.geometry as Point).coordinates as [number, number]);
      return Math.hypot(at.x - point.x, at.y - point.y);
    };
    const [nearest] = this.dotsNear(point, 14).sort((a, b) => distance(a) - distance(b));
    if (!nearest) return;

    const group = nearest.properties?.['cluster_id'];
    if (group === undefined) {
      this.select(Number(nearest.properties?.['id']));
      return;
    }
    const source = map.getSource('photos') as mapboxgl.GeoJSONSource;
    source.getClusterLeaves(group, 500, 0, (error, leaves) => {
      if (error || !leaves?.length) return;
      this.zone.run(() => this.openGroup(leaves as { geometry: Point; properties: unknown }[]));
    });
  }

  /** Zooms in on a group, or steps through it when its photos were all taken in one spot. */
  private openGroup(leaves: { geometry: Point; properties: unknown }[]) {
    const map = this.map!;
    const bounds = new mapboxgl.LngLatBounds();
    for (const leaf of leaves) bounds.extend(leaf.geometry.coordinates as [number, number]);
    const spread = Math.max(
      bounds.getEast() - bounds.getWest(),
      bounds.getNorth() - bounds.getSouth(),
    );
    if (spread > 0.01 && map.getZoom() < 15) {
      map.fitBounds(bounds, {
        padding: { ...this.padding(false), top: 80, right: 60, bottom: 60 },
        maxZoom: 15.5,
        duration: prefersReducedMotion() ? 0 : 1200,
      });
      return;
    }
    const ids = leaves
      .map((leaf) => Number((leaf.properties as { id: number }).id))
      .sort((a, b) => this.indexOf(a) - this.indexOf(b));
    const current = ids.indexOf(this.image()?.id ?? -1);
    this.select(ids[(current + 1) % ids.length]);
  }

  private indexOf(id: number) {
    return this.imgFeed.images().findIndex((image) => image.id === id);
  }

  private select(id: number) {
    this.zone.run(() => {
      if (id === this.image()?.id) this.updateMapSelection();
      else this.imgFeed.setMapIndexByImageId(id);
    });
  }

  private precacheNextThumbnails() {
    const images = this.imgFeed.images();
    const index = this.imgFeed.mapIndex();
    if (index === -1) return;
    for (const step of [1, -1]) {
      const neighbour = images[(index + step + images.length) % images.length];
      if (neighbour?.imageThumb) new Image().src = neighbour.imageThumb;
    }
  }
}
