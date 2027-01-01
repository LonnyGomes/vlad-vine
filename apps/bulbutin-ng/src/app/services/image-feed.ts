import { Injectable } from '@angular/core';
// Import directly from parse-photos static JSON export
import { imageDataResultsJSON } from 'parse-photos/shared';
import { Stats } from 'parse-photos/types';
import { cameraOptions, countryOptions, stateOptions } from './photo-filter';
import { Photo, placeName, UNKNOWN_COUNTRY } from './photo';
import { PHOTO_DESCRIPTIONS } from './photo-descriptions';
import { deriveTrips } from './trips';

/** The photo catalog. It is static, so everything here is computed once. */
@Injectable({
  providedIn: 'root',
})
export class ImageFeed {
  readonly mbStyleLight = 'mapbox://styles/uknowho/cmhq41w0s009101s54ierbhb1';
  readonly mbStyleDark = 'mapbox://styles/uknowho/cmi1csaap00g001s1g4rjfiqp';
  readonly photosPath = '/assets/bulbutin-images';
  readonly uploadUrl =
    'https://github.com/LonnyGomes/vlad-vine/blob/main/packages/parse-photos/UPLOAD.md';

  // Match the long edge to the display. Cap phones and data saver at 1440px.
  private readonly size = detailSize(innerWidth, innerHeight, devicePixelRatio, saveData());

  /** Newest first. */
  readonly images: readonly Photo[] = imageDataResultsJSON.images.map((image) => {
    const key = image.image.replace(/\.[^.]+$/, '');
    return {
      ...image,
      key,
      image: `${this.photosPath}/${this.size}-${image.image}.webp`,
      imageThumb: `${this.photosPath}/${image.imageThumb}`,
      timestamp: new Date(image.timestamp),
      place: placeName(image),
      description: PHOTO_DESCRIPTIONS[key] ?? '',
    };
  });

  readonly trips = deriveTrips([...this.images]);
  readonly countries = countryOptions([...this.images]);
  readonly states = stateOptions([...this.images]);
  readonly cameras = cameraOptions([...this.images]);

  readonly stats: Stats = {
    altitude: imageDataResultsJSON.altitudeStats,
    totals: {
      images: this.images.length,
      countries: this.countries.filter((country) => country.value !== UNKNOWN_COUNTRY).length,
      us: this.states.length,
    },
    countries: imageDataResultsJSON.countryTotals,
    states: imageDataResultsJSON.usTotals,
    distanceTraveled: imageDataResultsJSON.distanceTraveled,
  };

  getImageByKey(key: string | undefined): Photo | undefined {
    return this.images.find((image) => image.key === key);
  }

  tripOf(photo: Photo) {
    return this.trips.find((trip) => trip.photos.includes(photo))!;
  }
}

export function saveData() {
  return !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
}

export function detailSize(width: number, height: number, density: number, conserve: boolean) {
  return conserve || Math.min(width, height) < 600 || Math.max(width, height) * density <= 1440
    ? 1440
    : 2400;
}
