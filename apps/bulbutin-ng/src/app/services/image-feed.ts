import { Injectable, computed, signal } from '@angular/core';
import { Feature, FeatureCollection } from 'geojson';
// Import directly from parse-photos static JSON export
import { imageDataResultsJSON, genGeoJSONPoints, genGeoJSONRoute } from 'parse-photos/shared';
import { CountryInfo, ImageDataResults, ImageResult, Stats } from 'parse-photos/types';
import { Stop, buildStops } from './journey';

@Injectable({
  providedIn: 'root',
})
export class ImageFeed {
  readonly images = signal<ImageResult[]>([]);
  readonly imagePoints = signal<FeatureCollection>({
    type: 'FeatureCollection',
    features: [],
  });

  readonly imageRoute = signal<Feature>({
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: [],
    },
  });
  readonly stats = signal<Stats>({
    altitude: { min: 0, max: 0, average: 0 },
    totals: { images: 0, countries: 0, us: 0 },
    countries: [],
    states: [],
    distanceTraveled: 0,
  });
  readonly mapIndex = signal<number>(-1);
  readonly modalOpen = signal<boolean>(false);

  /** The photo the map or the photo view is on, if any. */
  readonly current = computed<ImageResult | undefined>(() => this.images()[this.mapIndex()]);
  /** Photos grouped by place, newest first. */
  readonly stops = computed(() => buildStops(this.images(), this.stats().distanceTraveled));
  readonly furthest = computed(() => Math.max(1, ...this.images().map((image) => image.distance)));
  /** The stop being read in the feed. Null on the other pages. */
  readonly readingStop = signal<Stop | null>(null);

  photosPath = '/assets/bulbutin-images';
  uploadUrl = 'https://github.com/LonnyGomes/vlad-vine/blob/main/packages/parse-photos/UPLOAD.md';

  constructor() {
    this.loadData();
  }

  nextMapIndex() {
    const currentIndex = this.mapIndex();
    const imagesLength = this.images().length;
    const nextIndex = (currentIndex + 1) % imagesLength;

    this.mapIndex.update(() => nextIndex);
  }

  prevMapIndex() {
    const imagesLength = this.images().length;
    // With nothing selected, "previous" starts from the end of the list
    const currentIndex = Math.max(0, this.mapIndex());
    const prevIndex = (currentIndex - 1 + imagesLength) % imagesLength;
    this.mapIndex.update(() => prevIndex);
  }

  openModal(imageId: number) {
    this.setMapIndexByImageId(imageId);
    this.modalOpen.set(true);
  }

  closeModal() {
    this.modalOpen.set(false);
  }

  clearSelection() {
    this.mapIndex.set(-1);
  }

  stopOf(image: ImageResult): Stop | undefined {
    return this.stops().find((stop) => stop.images.includes(image));
  }

  setMapIndexByImageId(index: number) {
    if (index >= 0 && index < this.images().length) {
      for (let i = 0; i < this.images().length; i++) {
        if (this.images()[i].id === index) {
          this.mapIndex.set(i);
          return;
        }
      }
    }
  }

  private loadData() {
    // Access the images array from the ImageDataResults structure
    const jsonResults = imageDataResultsJSON as ImageDataResults;
    const rawImages = jsonResults.images;

    const processedImages = rawImages.map((curImg: any) => ({
      ...curImg,
      image: `${this.photosPath}/${curImg.image}`,
      imageThumb: `${this.photosPath}/${curImg.imageThumb}`,
      timestamp: new Date(curImg.timestamp),
    })) as ImageResult[];
    const filerUnknownCountries = (countries: CountryInfo[]) =>
      countries.filter((ctry) => ctry.countryCode !== 'XX');

    const imagesPoints = genGeoJSONPoints(rawImages);
    this.images.set(processedImages);
    this.imagePoints.set(imagesPoints);

    const imageRoute = genGeoJSONRoute(rawImages);
    this.imageRoute.set(imageRoute);

    const stats: Stats = {
      altitude: {
        min: jsonResults.altitudeStats.min,
        max: jsonResults.altitudeStats.max,
        average: jsonResults.altitudeStats.average,
      },
      totals: {
        images: rawImages.length,
        countries: filerUnknownCountries(jsonResults.countryTotals).length,
        us: jsonResults.usTotals.length,
      },
      countries: jsonResults.countryTotals,
      states: jsonResults.usTotals,
      distanceTraveled: jsonResults.distanceTraveled,
    };

    this.stats.set(stats);
  }

  getImageById(id: number): ImageResult | undefined {
    return this.images().find((img) => img.id === id);
  }
}
