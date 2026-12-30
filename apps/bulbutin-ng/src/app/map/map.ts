import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  NgZone,
  OnDestroy,
  OnInit,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import mapboxgl from 'mapbox-gl';
import { ImageResult } from 'parse-photos';
import { environment } from '../../environments/environment';
import { getCSSColor } from '../../utils/getCSSColor';
import { mediaQuery } from '../../utils/media';
import { placeOf } from '../../utils/place';
import { Pager } from '../pager/pager';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { ImageFeed } from '../services/image-feed';
import { MapPopup } from './map-popup';

const POINTS = 'imagesLayer';
/** Half a 44px touch target. Points are drawn far smaller than a fingertip. */
const TAP_RADIUS = 22;
/** Room for the point itself, between its popup and the pager. */
const POINT_SPACE = 36;
/** Width of the zoom buttons with their margin. */
const CONTROL_COLUMN = 60;
/** Kept clear at the bottom, so the globe and the popups sit above the pager. */
const PAGER_SPACE = 56;
/** Mapbox draws a globe this wide at zoom 0. */
const GLOBE_SIZE = 163;
/** Replaces the style outright. A partial update would drop our layers without firing `style.load`. */
const WHOLE_STYLE = { diff: false } as Parameters<mapboxgl.Map['setStyle']>[1];

@Component({
  selector: 'app-map',
  imports: [Pager],
  templateUrl: './map.html',
  styleUrl: './map.scss',
})
export class Map implements OnInit, OnDestroy {
  protected imgFeed = inject(ImageFeed);
  private zone = inject(NgZone);
  private mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private map?: mapboxgl.Map;
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private lastWidth = 0;
  private popup = new MapPopup((id) => this.zone.run(() => this.imgFeed.openModal(id)));
  private isDarkMode = mediaQuery('(prefers-color-scheme: dark)');

  readonly status = signal<'loading' | 'ready' | 'failed'>('loading');
  readonly terrainEnabled = signal(false);
  protected currentPlace = computed(() => {
    const image = this.imgFeed.images()[this.imgFeed.mapIndex()];
    return image ? placeOf(image).label : '';
  });

  constructor() {
    effect(() => {
      this.imgFeed.mapIndex();
      // Only a new selection moves the map. A light/dark switch must not reopen a closed popup.
      untracked(() => {
        this.updateMapSelection();
        this.precacheNextThumbnails();
      });
    });

    let firstRun = true;
    effect(() => {
      const style = this.getMapStyle();
      // The map starts in the right style. After that, follow the system setting.
      if (!firstRun) this.map?.setStyle(style, WHOLE_STYLE);
      firstRun = false;
    });
  }

  private getMapStyle() {
    return this.isDarkMode() ? this.imgFeed.mbStyleDark : this.imgFeed.mbStyleLight;
  }

  ngOnInit() {
    // Mapbox listens to every pointer move and frame, none of which concerns Angular.
    this.zone.runOutsideAngular(() => this.createMap());
  }

  private createMap() {
    const container = this.mapContainer().nativeElement;
    const selected = this.imgFeed.images()[this.imgFeed.mapIndex()];

    try {
      this.map = new mapboxgl.Map({
        accessToken: environment.mapboxAccessToken,
        container,
        style: this.getMapStyle(),
        center: [-50, 30], // prefer western hemisphere start
        zoom: this.wholeGlobeZoom(container),
      });
    } catch {
      // No WebGL, or no access token in this build.
      this.status.set('failed');
      return;
    }

    this.map.setPadding({ top: 0, right: 0, left: 0, bottom: PAGER_SPACE });
    this.map.addControl(new mapboxgl.NavigationControl());

    // Fires for the first style and again after each light/dark switch, which drops our layers.
    this.map.on('style.load', () => {
      this.map!.setFog(this.atmosphere());
      this.addTerrainSource();
      if (this.terrainEnabled()) this.addTerrain();
      this.addImageRoute();
      this.addImageLayer();
      // A light/dark switch stops a flight halfway, so finish it.
      if (this.status() === 'ready') this.frameSelection();
    });
    this.lastWidth = container.clientWidth;
    this.map.on('resize', () => this.onResize());
    this.map.on('load', () => this.status.set('ready'));
    this.map.on('error', () => {
      if (this.status() === 'loading' && !this.map?.isStyleLoaded()) this.status.set('failed');
    });

    this.map.on('click', (e) => this.selectNearestPoint(e));
    this.map.on('mouseenter', POINTS, () => (this.map!.getCanvas().style.cursor = 'pointer'));
    this.map.on('mouseleave', POINTS, () => (this.map!.getCanvas().style.cursor = ''));

    if (selected) this.showSelection(selected);
  }

  /** The zoom at which the globe fills most of the map, whatever the size of the screen. */
  private wholeGlobeZoom({ clientWidth, clientHeight }: HTMLElement) {
    const size = 0.84 * Math.min(clientWidth, clientHeight - PAGER_SPACE);
    return Math.max(0, Math.log2(size / GLOBE_SIZE));
  }

  private selectNearestPoint({ point }: mapboxgl.MapMouseEvent) {
    const map = this.map!;
    if (!map.getLayer(POINTS)) return;

    const distance = (feature: mapboxgl.GeoJSONFeature) => {
      const { x, y } = map.project(
        (feature.geometry as GeoJSON.Point).coordinates as [number, number],
      );
      return Math.hypot(x - point.x, y - point.y);
    };
    const [nearest] = map
      .queryRenderedFeatures(
        [
          [point.x - TAP_RADIUS, point.y - TAP_RADIUS],
          [point.x + TAP_RADIUS, point.y + TAP_RADIUS],
        ],
        { layers: [POINTS] },
      )
      .sort((a, b) => distance(a) - distance(b));
    if (!nearest) return;

    const id = Number(nearest.properties?.['id']);
    if (id === this.imgFeed.images()[this.imgFeed.mapIndex()]?.id) {
      this.updateMapSelection(); // Tapped again: bring its popup back
    } else {
      this.imgFeed.setMapIndexByImageId(id);
    }
  }

  updateMapSelection() {
    const image = this.imgFeed.images()[this.imgFeed.mapIndex()];
    if (!this.map || !image) return;

    if (this.map.getLayer(POINTS)) this.stylePoints(image.id);
    this.showSelection(image);
  }

  private showSelection(image: ImageResult) {
    const map = this.map!;
    const place = placeOf(image);
    const details = [new DateFormatPipe().transform(image.timestamp)];
    if (image.altitude) details.push(`${Math.round(image.altitude).toLocaleString('en-US')} feet`);
    this.popup.show(map, image, place, details);

    this.flyToImage(image);
  }

  private flyToImage(image: ImageResult) {
    this.map!.flyTo({
      center: [image.longitude, image.latitude],
      zoom: 14,
      pitch: 65, // Angle the camera (0-85 degrees)
      bearing: 0,
      offset: [0, this.pointOffset()],
      essential: false, // Jumps instead of flying when reduced motion is preferred
    });
  }

  /** Brings an open popup back into place after the map has changed around it. */
  private frameSelection() {
    const image = this.imgFeed.images()[this.imgFeed.mapIndex()];
    if (image && this.popup.isOpen) this.flyToImage(image);
  }

  /**
   * How far below the centre a point goes so that its popup fits above it.
   * The two are centred together in the space the controls leave free.
   */
  private pointOffset(): number {
    const { clientWidth, clientHeight } = this.mapContainer().nativeElement;
    const pager = this.host.querySelector<HTMLElement>('app-pager')!;
    const zoomControls = this.host.querySelector<HTMLElement>('.mapboxgl-ctrl-top-right');

    const besideControls = clientWidth / 2 - this.popup.width / 2 > CONTROL_COLUMN;
    const top = besideControls ? 0 : (zoomControls?.offsetHeight ?? 0);
    const space = pager.offsetTop - top;
    const needed = this.popup.height + POINT_SPACE;
    const y = top + Math.min(space, (space + needed) / 2) - POINT_SPACE / 2;
    return y - (clientHeight - PAGER_SPACE) / 2;
  }

  /** Turning a phone changes the popup's shape and the room around it. */
  private onResize() {
    const width = this.mapContainer().nativeElement.clientWidth;
    if (width === this.lastWidth) return;
    this.lastWidth = width;

    this.frameSelection();
    if (this.imgFeed.mapIndex() === -1) {
      this.map!.setZoom(this.wholeGlobeZoom(this.mapContainer().nativeElement));
    }
  }

  private stylePoints(selectedId: number) {
    const ring = this.isDarkMode() ? '#eaf1f7' : '#ffffff';
    const isSelected = ['==', ['get', 'id'], selectedId];
    const pick = (selected: string, other: string) =>
      ['case', isSelected, selected, other] as mapboxgl.ExpressionSpecification;

    this.map!.setPaintProperty(POINTS, 'circle-color', pick(ring, getCSSColor('--primary-color')));
    this.map!.setPaintProperty(
      POINTS,
      'circle-stroke-color',
      pick(getCSSColor('--primary-color-dark'), ring),
    );
    // Keeps the selected point on top where photos were taken close together.
    this.map!.setLayoutProperty(POINTS, 'circle-sort-key', ['case', isSelected, 1, 0]);
  }

  private addTerrainSource() {
    if (this.map!.getSource('mapbox-dem')) return;
    this.map!.addSource('mapbox-dem', {
      type: 'raster-dem',
      url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
      tileSize: 512,
      maxzoom: 14,
    });
  }

  /** The sky around the globe, in the site's blues. The map style's own colour filter would grey them. */
  private atmosphere(): mapboxgl.FogSpecification {
    const unfiltered = {
      'color-use-theme': 'none',
      'high-color-use-theme': 'none',
      'space-color-use-theme': 'none',
    };
    return this.isDarkMode()
      ? {
          ...unfiltered,
          color: 'rgba(41, 128, 185, 0.4)',
          'high-color': '#1c4a6b',
          'space-color': '#18222c',
          'horizon-blend': 0.015,
          'star-intensity': 0.35,
        }
      : {
          ...unfiltered,
          color: 'rgba(255, 255, 255, 0.6)',
          'high-color': '#a8cfec',
          'space-color': '#dbe6ef',
          'horizon-blend': 0.015,
          'star-intensity': 0,
        };
  }

  private addTerrain() {
    this.map!.setTerrain({
      source: 'mapbox-dem',
      exaggeration: 1.5, // Makes elevation changes more visible (1.0 = realistic)
    });
    this.map!.setFog({ ...this.atmosphere(), range: [0.5, 10], 'horizon-blend': 0.05 }); // Haze over distant peaks
  }

  private addImageLayer() {
    if (this.map!.getSource('imagesSource')) return;
    this.map!.addSource('imagesSource', { type: 'geojson', data: this.imgFeed.imagePoints() });
    this.map!.addLayer({
      id: POINTS,
      type: 'circle',
      source: 'imagesSource',
      paint: {
        // Smaller on the whole globe, where neighbouring photos would merge into a blot.
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 4.5, 6, 8],
        'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 1, 1.5, 6, 3],
        'circle-emissive-strength': 1,
      },
    });
    this.stylePoints(this.imgFeed.images()[this.imgFeed.mapIndex()]?.id ?? -1);
  }

  private addImageRoute() {
    if (this.map!.getSource('imageRouteSource')) return;
    this.map!.addSource('imageRouteSource', { type: 'geojson', data: this.imgFeed.imageRoute() });
    this.map!.addLayer({
      id: 'imageRouteLayer',
      type: 'line',
      source: 'imageRouteSource',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': getCSSColor('--primary-color'),
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 2, 6, 4],
        'line-opacity': 0.8,
        'line-emissive-strength': 1,
        'line-dasharray': [2, 2],
      },
    });
  }

  private precacheNextThumbnails() {
    const images = this.imgFeed.images();
    const currentIndex = this.imgFeed.mapIndex();
    if (currentIndex === -1) return;

    for (const step of [1, images.length - 1]) {
      new Image().src = images[(currentIndex + step) % images.length].imageThumb;
    }
  }

  next() {
    this.imgFeed.nextMapIndex();
  }

  prev() {
    this.imgFeed.prevMapIndex();
  }

  toggleTerrain() {
    this.terrainEnabled.update((enabled) => !enabled);
    if (!this.map?.isStyleLoaded() && !this.map?.getSource('mapbox-dem')) return; // Applied on style.load

    if (this.terrainEnabled()) {
      this.addTerrain();
    } else {
      this.map.setTerrain(null);
      this.map.setFog(this.atmosphere());
    }

    // Hills lift the point and its popup, so frame them again.
    this.map.once('idle', () => this.frameSelection());
  }

  ngOnDestroy() {
    this.map?.remove();
  }
}
