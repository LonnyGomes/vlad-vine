import type { GeocodeResult } from "./geocoder-online.js";

export interface PhotoCorrection {
  sourceHash: string;
  /** Calendar day for sorting only. No capture time is known. */
  estimatedDay: string;
  tripStart?: string;
  place?: GeocodeResult;
  coordinates?: { latitude: number; longitude: number };
}

// Keep corrections separate from originals. Bind them to the exact files so
// replacing an image under the same name never inherits the old trip or pin.
const corrections: Record<string, PhotoCorrection> = {
  // The EXIF/IPTC dates are from January 2026. Place the evening in Lombok
  // just before the first Singapore photo on Sep 10, on the same Aug-Sep trip.
  "IMG_1476.jpeg": {
    sourceHash:
      "ee97b38a3aa16f69fe48d47797c492b72969f7211848dcd5ebb692e71e23a1c0",
    estimatedDay: "2025-09-09",
    tripStart: "2025-08-16",
  },
};

export function photoCorrection(
  image: string,
  sourceHash: string,
): PhotoCorrection | undefined {
  const correction = corrections[image];
  return correction?.sourceHash === sourceHash ? correction : undefined;
}
