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
const corrections: Record<string, PhotoCorrection> = {};

export function photoCorrection(
  image: string,
  sourceHash: string,
): PhotoCorrection | undefined {
  const correction = corrections[image];
  return correction?.sourceHash === sourceHash ? correction : undefined;
}
