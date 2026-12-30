import type { GeocodeResult } from "./geocoder-online.js";

export interface PhotoCorrection {
  sourceHash: string;
  /** Calendar day for sorting only. No capture time is known. */
  estimatedDay: string;
  tripStart?: string;
  place?: GeocodeResult;
  coordinates?: { latitude: number; longitude: number };
}

const bonaire = (name: string): GeocodeResult => ({
  name,
  countryCode: "BQ",
  countryName: "Bonaire",
  adminName1: "Bonaire",
  flag: "🇧🇶",
  distance: 0,
});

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
  // The traveler dates the visit to around Jan 26. Keep the three supplied
  // rough pins, whose GPS timestamps reflect geotagging in December.
  "1644.jpg": {
    sourceHash:
      "315b2847bbdd4889227d9d6f582bbdabfdb110066669a53a343fd46636c5058b",
    estimatedDay: "2026-01-26",
    place: bonaire("South coast"),
  },
  "1688.jpg": {
    sourceHash:
      "90e8aea1726ca5ff8539cee138d9907bf3a2f5d0668a077a2df4bfa748645760",
    estimatedDay: "2026-01-26",
    place: bonaire("Belnem waterfront"),
  },
  "DF1A3E46-4BB5-4900-A268-CDAEEE931E28.jpg": {
    sourceHash:
      "e4731a8e9525b513ae7f9afabb8e100728a42a3d29be235f686a442c5202a8f9",
    estimatedDay: "2026-01-26",
    place: bonaire("Belnem waterfront"),
  },
  // No GPS. The sandy shore and tree cover fit several beaches. Use nearby
  // Windsock as a reference point, not a verified camera position.
  "4B3D1447-AFE7-4E8D-95BB-D95223BF9506.jpg": {
    sourceHash:
      "eff273767208dbb0f1e68931ad1b5a6b7bc915350d6912926ef3ddd008f994a2",
    estimatedDay: "2026-01-26",
    place: bonaire("Windsock Beach area"),
    coordinates: { latitude: 12.1333, longitude: -68.2817 },
  },
};

export function photoCorrection(
  image: string,
  sourceHash: string,
): PhotoCorrection | undefined {
  const correction = corrections[image];
  return correction?.sourceHash === sourceHash ? correction : undefined;
}
