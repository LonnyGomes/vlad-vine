// After npm run build, run npx tsx examples/usage.ts from this package.
import { loadImageData } from "parse-photos/data";
import type { ImageResult } from "parse-photos/types";

const data = await loadImageData();
const byCountry = new Map<string, ImageResult[]>();

for (const photo of data.images) {
  const group = byCountry.get(photo.countryCode) ?? [];
  group.push(photo);
  byCountry.set(photo.countryCode, group);
}

console.log("Photos", data.images.length);
console.log("Countries", byCountry.size - Number(byCountry.has("XX")));
console.log("Unresolved", byCountry.get("XX")?.length ?? 0);
console.log("Total miles traveled", data.distanceTraveled);
console.log(
  "Farthest distance from home",
  Math.max(0, ...data.images.map((i) => i.distance)),
);
console.log(
  "Most recent photos",
  data.images.slice(0, 5).map((i) => i.image),
);
