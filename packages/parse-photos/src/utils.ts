import path from "node:path";
import fs from "node:fs/promises";
import exifr from "exifr";
import sharp from "sharp";
import type { ImageResult, ImageDataResults } from "./models.js";
import {
  createLookup,
  hash,
  readCache,
  type CachedPhoto,
} from "./import-cache.js";
import { writeIfChanged } from "./data.js";
import { photoCorrection, type PhotoCorrection } from "./photo-corrections.js";
import { captureTimestamp } from "./timestamp.js";
import {
  calcTotalCountries,
  calcAltitudes,
  calcTotalUSStates,
  genGeoJSONPoints,
} from "./shared.js";

async function extractMetadata(
  source: Buffer,
  image: string,
  imageThumb: string,
  prior: ImageResult | undefined,
  correction: PhotoCorrection | undefined,
  lookup: ReturnType<typeof createLookup>,
  id: number,
  homeCoords: readonly [lon: number, lat: number],
): Promise<ImageResult> {
  const metadata = await exifr.parse(source, { reviveValues: false });
  const metersToFeet = (meters: number, belowSeaLevel: number): number =>
    Math.round(meters * 3.28084) * (belowSeaLevel === 1 ? -1 : 1);
  const kmhToMph = (kmh: number): number => {
    return kmh * 0.621371;
  };

  const {
    GPSSpeed,
    GPSAltitude,
    GPSAltitudeRef,
    DateTimeOriginal,
    OffsetTimeOriginal,
    Make,
    Model,
  } = metadata ?? {};
  const { latitude, longitude } = correction?.coordinates ?? metadata ?? {};
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    throw new Error(`Image ${image} is missing GPS coordinates`);
  }

  const distance = haversineDistance(longitude, latitude, ...homeCoords);

  // convert value to number
  const isBelowSeaLevel =
    GPSAltitudeRef !== undefined ? Number(GPSAltitudeRef) : undefined;
  if (!DateTimeOriginal && !correction) {
    throw new Error(`Image ${image} is missing DateTimeOriginal EXIF data`);
  }
  const sameLocation =
    prior?.latitude === latitude && prior?.longitude === longitude;
  const timestamp = correction
    ? new Date(`${correction.estimatedDay}T12:00:00Z`)
    : captureTimestamp(
        DateTimeOriginal,
        OffsetTimeOriginal,
        sameLocation && !prior?.dateEstimated ? prior?.timestamp : undefined,
      );

  const location =
    correction?.place ??
    (await lookup(longitude, latitude).catch((error: Error) => {
      throw new Error(`${image}: ${error.message}`);
    }));
  const {
    name: geoName,
    countryCode,
    countryName,
    adminName1,
    adminName2,
    flag,
    distance: geoDistance,
  } = location;

  // generate formatted name based on if US or not
  const region = countryCode === "US" && adminName1 ? adminName1 : countryName;
  const formattedName =
    !correction?.place &&
    sameLocation &&
    prior?.countryCode === countryCode &&
    prior.geoName === geoName &&
    prior.adminName1 === adminName1
      ? prior.formattedName
      : geoName === region
        ? geoName
        : `${geoName}, ${region}`;

  return {
    id,
    image,
    imageThumb,
    altitude: GPSAltitude
      ? metersToFeet(GPSAltitude, isBelowSeaLevel ?? 0)
      : undefined,
    timestamp,
    dateEstimated: correction ? true : undefined,
    tripStart: correction?.tripStart,
    locationSource: correction?.coordinates
      ? "estimated"
      : correction?.place
        ? "approximate"
        : undefined,
    speed: GPSSpeed ? kmhToMph(GPSSpeed) : 0,
    make: Make,
    model: Model,
    latitude,
    longitude,
    geoName,
    formattedName,
    countryCode,
    countryName,
    flag,
    adminName1,
    adminName2,
    geoDistance,
    distance,
  };
}

/**
 * Uses the haversine formula (great-circle distance on a sphere)
 * to Calculate the great-circle ("as the crow flies") distance between two lat/lon pairs.
 * a = sin²(Δφ/2) + cos φ1 * cos φ2 * sin²(Δλ/2)
 * c = 2 * atan2(√a, √(1−a))
 * d = R * c
 *
 * @param lon1 Longitude of first point in decimal degrees
 * @param lat1 Latitude of first point in decimal degrees
 * @param lon2 Longitude of second point in decimal degrees
 * @param lat2 Latitude of second point in decimal degrees
 * @returns Distance in mile
 */
function haversineDistance(
  lon1: number,
  lat1: number,
  lon2: number,
  lat2: number,
): number {
  const toRadians = (deg: number) => (deg * Math.PI) / 180;
  const kmsToMiles = (km: number) => Math.round(km * 0.621371);

  const R = 6371; // Earth radius in km
  const φ1 = toRadians(lat1);
  const φ2 = toRadians(lat2);
  const Δφ = toRadians(lat2 - lat1);
  const Δλ = toRadians(lon2 - lon1);

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const d = R * c;
  return kmsToMiles(d);
}

interface ImportOptions {
  previous?: ImageResult[];
  retryUnknown?: boolean;
}

export async function processImages(
  basePath: string,
  homeCoords: readonly [lon: number, lat: number],
  options: ImportOptions = {},
): Promise<ImageDataResults> {
  const cachePath = path.join(basePath, ".import-cache.json");
  const cache = await readCache(cachePath);
  const previous =
    options.previous ?? Array.from(cache.values(), (entry) => entry.record);
  const byName = new Map(previous.map((row) => [row.image, row]));
  const lookup = createLookup(previous, !!options.retryUnknown);
  const files = (await fs.readdir(basePath, { withFileTypes: true }))
    .filter(
      (entry) => entry.isFile() && /\.(jpe?g|png|tiff|heic)$/i.test(entry.name),
    )
    .map((entry) => entry.name)
    .sort();
  if (!files.length) throw new Error("No source photos found");

  // The viewer requires dense IDs. Keep existing IDs where possible and fill
  // gaps left by removals before allocating new IDs.
  const used = new Set(files.map((name) => byName.get(name)?.id));
  let nextId = 0;
  const entries: CachedPhoto[] = [];
  const thumbnails = new Map<string, Buffer>();
  const seen = new Set<string>();

  // Sequential processing bounds both live API requests and decoded images.
  for (const image of files) {
    const imageThumb = `thumb-${path.parse(image).name}.webp`;
    const thumbPath = path.join(basePath, imageThumb);
    const key = imageThumb.toLowerCase();
    if (seen.has(key))
      throw new Error(`Conflicting thumbnail name: ${imageThumb}`);
    seen.add(key);
    const prior = byName.get(image);
    while (used.has(nextId)) nextId++;
    const id = prior && prior.id < files.length ? prior.id : nextId++;
    const source = await fs.readFile(path.join(basePath, image));
    const sourceHash = hash(source);
    const correction = photoCorrection(image, sourceHash);
    const correctionHash = correction
      ? hash(Buffer.from(JSON.stringify(correction)))
      : undefined;
    const cached = cache.get(image);
    const unchanged = cached?.sourceHash === sourceHash;
    const reuse =
      unchanged &&
      cached.correctionHash === correctionHash &&
      prior &&
      JSON.stringify(cached.record) === JSON.stringify(prior) &&
      !(options.retryUnknown && prior.countryCode === "XX");
    const record = reuse
      ? {
          ...prior,
          id,
          timestamp: new Date(prior.timestamp),
          distance: haversineDistance(
            prior.longitude,
            prior.latitude,
            ...homeCoords,
          ),
        }
      : await extractMetadata(
          source,
          image,
          imageThumb,
          cached && !unchanged ? undefined : prior,
          correction,
          lookup,
          id,
          homeCoords,
        );

    let thumbnailHash = unchanged ? cached.thumbnailHash : undefined;
    if (thumbnailHash) {
      try {
        if (hash(await fs.readFile(thumbPath)) !== thumbnailHash)
          thumbnailHash = undefined;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        thumbnailHash = undefined;
      }
    }
    if (!thumbnailHash) {
      const thumbnail = await sharp(source)
        .rotate()
        .resize(600, 600, { fit: "cover", position: "center" })
        .webp({ quality: 80 })
        .toBuffer();
      thumbnails.set(thumbPath, thumbnail);
      thumbnailHash = hash(thumbnail);
    }
    entries.push({ sourceHash, correctionHash, thumbnailHash, record });
  }

  // Finish every lookup before replacing any files.
  for (const [file, data] of thumbnails) await writeIfChanged(file, data);
  await writeIfChanged(cachePath, Buffer.from(JSON.stringify(entries)));
  const images = entries
    .map((entry) => entry.record)
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  let totalDistance = 0;
  let prevCoord: [number, number] = [...homeCoords];

  // Iterate in reverse (oldest to newest) to calculate distance traveled
  for (let i = images.length - 1; i >= 0; i--) {
    const image = images[i];
    if (image.longitude !== undefined && image.latitude !== undefined) {
      const distance = haversineDistance(
        prevCoord[0],
        prevCoord[1],
        image.longitude,
        image.latitude,
      );
      totalDistance += distance;
      prevCoord = [image.longitude, image.latitude];
    }
  }

  const countryTotals = calcTotalCountries(images);
  const usTotals = calcTotalUSStates(images);
  const altitudeStats = calcAltitudes(images);
  const imagesPoints = genGeoJSONPoints(images);

  return {
    altitudeStats,
    countryTotals,
    images,
    usTotals,
    imagesPoints,
    distanceTraveled: totalDistance,
  };
}
