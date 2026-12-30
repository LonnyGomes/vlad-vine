import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import type { ImageResult } from "./models.js";
import { cachedGeocoder, type GeocodeResult } from "./geocoder-online.js";

export interface CachedPhoto {
  sourceHash: string;
  correctionHash?: string;
  thumbnailHash: string;
  record: ImageResult;
}

export const hash = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

export async function readCache(
  file: string,
): Promise<Map<string, CachedPhoto>> {
  try {
    const entries: CachedPhoto[] = JSON.parse(await fs.readFile(file, "utf8"));
    return new Map(entries.map((entry) => [entry.record.image, entry]));
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== "ENOENT" &&
      !(error instanceof SyntaxError) &&
      !(error instanceof TypeError)
    )
      throw error;
    return new Map();
  }
}

// The catalog also serves as a durable location cache on fresh checkouts.
// Never round coordinates or assume that nearby photos share an address.
export function createLookup(previous: ImageResult[], retryUnknown: boolean) {
  const locations = new Map<string, GeocodeResult>();
  for (const row of previous) {
    // An approximate pin is specific to a particular photo.
    if (row.locationSource) continue;
    const key = `${row.longitude},${row.latitude}`;
    if (row.countryCode === "XX" && (retryUnknown || locations.has(key)))
      continue;
    locations.set(key, {
      name: row.geoName,
      countryCode: row.countryCode,
      countryName: row.countryName,
      flag: row.flag,
      adminName1: row.adminName1,
      adminName2: row.adminName2,
      distance: row.geoDistance,
    });
  }

  return cachedGeocoder(locations);
}
