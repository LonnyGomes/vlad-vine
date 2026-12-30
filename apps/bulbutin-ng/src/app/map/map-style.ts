import type { ExpressionSpecification, StyleSpecification } from 'mapbox-gl';
import type { FeatureCollection } from 'geojson';
import { PlaceColour } from '../services/journey';
import { oklchToHex } from '../../utils/oklch';

export interface MapInk {
  dark: boolean;
  /** Bulbutin's blue. */
  blue: string;
  onBlue: string;
  page: string;
  ink: string;
}

export interface MapData {
  points: FeatureCollection;
  route: FeatureCollection;
  /** Colour of each country he has been to, by ISO code. */
  countries: ReadonlyMap<string, PlaceColour>;
}

const LABEL_FONT = ['DIN Pro Bold', 'Arial Unicode MS Bold'];

/**
 * A flat world with no blue water. Countries he has not been to are grey, countries he has been to
 * take the colour of his photos there, and the only blue on the map is him.
 */
export function buildMapStyle(
  { dark, blue, onBlue, page, ink }: MapInk,
  { points, route, countries }: MapData,
  terrain: boolean,
): StyleSpecification {
  const water = dark ? '#26221e' : '#f3f1ee';
  const land = dark ? '#46403a' : '#d3cdc6';
  const road = dark ? '#161310' : '#ffffff';
  const placeFill = ({ h, c }: PlaceColour) =>
    oklchToHex(dark ? 0.44 : 0.83, Math.max(0.05, c) * (dark ? 0.75 : 0.95), h);

  const countryFill = ['match', ['get', 'iso_3166_1']] as unknown[];
  for (const [code, colour] of countries) countryFill.push(code, placeFill(colour));
  countryFill.push(land);

  const worldview: ExpressionSpecification = [
    'all',
    ['==', ['get', 'disputed'], 'false'],
    ['any', ['==', 'all', ['get', 'worldview']], ['in', 'US', ['get', 'worldview']]],
  ];
  const terrainVisibility = terrain ? 'visible' : 'none';

  return {
    version: 8,
    projection: { name: 'globe' },
    glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf',
    fog: {
      color: page,
      'high-color': page,
      'space-color': page,
      'horizon-blend': 0.006,
      'star-intensity': 0,
      // Distance haze suits the hills, but on the globe it would fade dots near the edge
      range: terrain ? [1, 11] : [10, 20],
    },
    sources: {
      streets: { type: 'vector', url: 'mapbox://mapbox.mapbox-streets-v8' },
      countries: { type: 'vector', url: 'mapbox://mapbox.country-boundaries-v1' },
      contours: { type: 'vector', url: 'mapbox://mapbox.mapbox-terrain-v2' },
      dem: {
        type: 'raster-dem',
        url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
        tileSize: 512,
        maxzoom: 14,
      },
      route: { type: 'geojson', data: route },
      photos: {
        type: 'geojson',
        data: points,
        cluster: true,
        clusterRadius: 34,
        // Several photos can share one exact spot, so grouping never fully stops
        clusterMaxZoom: 22,
      },
    },
    ...(terrain ? { terrain: { source: 'dem', exaggeration: 1.5 } } : {}),
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': land } },
      {
        id: 'visited',
        type: 'fill',
        source: 'countries',
        'source-layer': 'country_boundaries',
        filter: worldview,
        paint: { 'fill-color': countryFill as ExpressionSpecification },
      },
      {
        id: 'hills',
        type: 'hillshade',
        source: 'dem',
        layout: { visibility: terrainVisibility },
        paint: {
          'hillshade-exaggeration': 0.65,
          'hillshade-shadow-color': dark ? '#0b0906' : '#5a4f44',
          'hillshade-highlight-color': dark ? '#8a8178' : '#ffffff',
          'hillshade-accent-color': dark ? '#0b0906' : '#5a4f44',
        },
      },
      {
        id: 'contours',
        type: 'line',
        source: 'contours',
        'source-layer': 'contour',
        layout: { visibility: terrainVisibility },
        paint: { 'line-color': ink, 'line-opacity': 0.28, 'line-width': 1 },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'streets',
        'source-layer': 'water',
        paint: { 'fill-color': water },
      },
      {
        id: 'roads',
        type: 'line',
        source: 'streets',
        'source-layer': 'road',
        minzoom: 6,
        filter: [
          'match',
          ['get', 'class'],
          ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'street'],
          true,
          false,
        ],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': road,
          'line-opacity': dark ? 0.75 : 0.9,
          'line-width': [
            'interpolate',
            ['exponential', 1.5],
            ['zoom'],
            6,
            ['match', ['get', 'class'], ['motorway', 'trunk'], 0.8, 0],
            11,
            [
              'match',
              ['get', 'class'],
              ['motorway', 'trunk'],
              3,
              ['primary', 'secondary'],
              1.6,
              0.5,
            ],
            16,
            ['match', ['get', 'class'], ['motorway', 'trunk'], 16, ['primary', 'secondary'], 11, 6],
          ],
        },
      },
      {
        id: 'buildings',
        type: 'fill',
        source: 'streets',
        'source-layer': 'building',
        minzoom: 14,
        paint: { 'fill-color': ink, 'fill-opacity': 0.12 },
      },
      {
        id: 'borders',
        type: 'line',
        source: 'streets',
        'source-layer': 'admin',
        filter: [
          'all',
          ['==', ['get', 'maritime'], 'false'],
          ['==', ['get', 'disputed'], 'false'],
          ['match', ['get', 'worldview'], ['all', 'US'], true, false],
          ['any', ['==', ['get', 'admin_level'], 0], ['==', ['get', 'iso_3166_1'], 'US']],
        ],
        paint: {
          'line-color': page,
          'line-width': ['match', ['get', 'admin_level'], 0, 1.5, 0.75],
        },
      },
      {
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': blue,
          'line-width': ['interpolate', ['linear'], ['zoom'], 0, 3, 5, 5, 12, 8],
        },
      },
      {
        id: 'places',
        type: 'symbol',
        source: 'streets',
        'source-layer': 'place_label',
        filter: [
          'all',
          ['match', ['get', 'class'], ['country', 'settlement'], true, false],
          ['match', ['get', 'worldview'], ['all', 'US'], true, false],
          ['<=', ['get', 'filterrank'], ['step', ['zoom'], 1, 4, 2, 9, 3]],
        ],
        layout: {
          'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']],
          'text-font': LABEL_FONT,
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1,
            ['match', ['get', 'class'], 'country', 12, 10],
            6,
            ['match', ['get', 'class'], 'country', 20, 14],
            13,
            20,
          ],
          'text-max-width': 7,
          'text-padding': 6,
        },
        paint: {
          'text-color': ink,
          'text-halo-color': page,
          'text-halo-width': 1.4,
        },
      },
      {
        id: 'dots',
        type: 'circle',
        source: 'photos',
        paint: {
          'circle-color': blue,
          'circle-radius': [
            'case',
            ['has', 'point_count'],
            ['+', 9, ['*', 2.4, ['sqrt', ['get', 'point_count']]]],
            9,
          ],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': page,
          'circle-pitch-alignment': 'viewport',
        },
      },
      {
        id: 'counts',
        type: 'symbol',
        source: 'photos',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['to-string', ['get', 'point_count']],
          'text-font': LABEL_FONT,
          'text-size': 14,
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        },
        paint: { 'text-color': onBlue },
      },
    ],
  };
}

/** Lines this far north pile up around the pole and turn into a blot. */
const MAX_LATITUDE = 72;

/**
 * Points along the great circle from `a` to `b`, the way a plane goes. A route that would cross
 * the pole is drawn as a plain arc below it instead.
 */
export function greatCircle(a: number[], b: number[], degreesPerStep = 2): number[][] {
  const rad = Math.PI / 180;
  const vector = ([lng, lat]: number[]) => [
    Math.cos(lat * rad) * Math.cos(lng * rad),
    Math.cos(lat * rad) * Math.sin(lng * rad),
    Math.sin(lat * rad),
  ];
  const [from, to] = [vector(a), vector(b)];
  const dot = Math.min(1, Math.max(-1, from[0] * to[0] + from[1] * to[1] + from[2] * to[2]));
  const angle = Math.acos(dot);
  const steps = Math.ceil(angle / rad / degreesPerStep);
  if (steps < 2) return [a, b];

  const line: number[][] = [];
  let previousLng = a[0];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = Math.sin((1 - t) * angle) / Math.sin(angle);
    const q = Math.sin(t * angle) / Math.sin(angle);
    const [x, y, z] = [0, 1, 2].map((axis) => p * from[axis] + q * to[axis]);
    let lng = Math.atan2(y, x) / rad;
    // Keep going past 180 instead of jumping back across the whole map
    while (lng - previousLng > 180) lng -= 360;
    while (lng - previousLng < -180) lng += 360;
    previousLng = lng;
    line.push([lng, Math.atan2(z, Math.hypot(x, y)) / rad]);
  }
  if (Math.max(...line.map(([, lat]) => lat)) <= MAX_LATITUDE) return line;

  const endLng = line[steps][0];
  const peak = MAX_LATITUDE - Math.max(a[1], b[1]);
  return line.map((_, i) => {
    const t = i / steps;
    return [
      a[0] + (endLng - a[0]) * t,
      a[1] + (b[1] - a[1]) * t + peak * 0.8 * Math.sin(Math.PI * t),
    ];
  });
}

/** One line per leg, skipping legs that go nowhere. */
export function routeLegs(coordinates: number[][]): FeatureCollection {
  const features: FeatureCollection['features'] = [];
  for (let i = 1; i < coordinates.length; i++) {
    const [a, b] = [coordinates[i - 1], coordinates[i]];
    if (a[0] === b[0] && a[1] === b[1]) continue;
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: greatCircle(a, b) },
    });
  }
  return { type: 'FeatureCollection', features };
}
