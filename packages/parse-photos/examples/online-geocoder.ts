// From packages/parse-photos, run npx tsx examples/online-geocoder.ts.
// This example makes two live lookups with the configured Google key.
import { geocodeBatch } from "../src/geocoder-online.js";

const locations = [
  { longitude: -77.0369, latitude: 38.9072 },
  { longitude: -0.1276, latitude: 51.5074 },
  { longitude: -77.0369, latitude: 38.9072 },
];

const results = await geocodeBatch(locations);
for (const place of results) {
  console.log(place.name, place.countryName, place.flag);
}
