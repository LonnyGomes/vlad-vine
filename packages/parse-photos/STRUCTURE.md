# Photo processing in the npm workspace

From the repository root, run `npm run build:parse` to compile the package into `dist/`. See the [import instructions](README.md#importing-photos) to update the catalog.

| Entry point | Intended use |
| --- | --- |
| `parse-photos/shared` | Static catalog, GeoJSON builders and aggregation helpers for Angular or Node |
| `parse-photos/types` | Type-only imports such as `ImageResult`, `ImageDataResults` and `Stats` |
| `parse-photos/data` | Node filesystem helpers for loading and saving the package catalog |
| `parse-photos` | Node processing, data helpers and common types |

The Angular [image feed](../../apps/bulbutin-ng/src/app/services/image-feed.ts) reads the static JSON through `parse-photos/shared`. JSON timestamps are strings. The Node loader revives them as dates.

## Where to make changes

- [CLI](src/index.ts) loads the existing catalog, selects the home coordinates and saves successful imports.
- [Processor](src/utils.ts) reads EXIF, prepares thumbnails, assigns IDs and calculates the route distance.
- [Timestamp parser](src/timestamp.ts) handles camera offsets.
- [Import cache](src/import-cache.ts) compares fingerprints and seeds coordinate lookups.
- [Google adapter](src/geocoder-online.ts) handles response selection and retries. See the [geocoder guide](GEOCODER.md).
- [Shared helpers](src/shared.ts) build the map and statistics data.
- [Asset copy script](scripts/copy-images.mjs) copies the files listed in the catalog into the Angular public directory.
- [Tests](test/) exercise timestamps, geocoding and incremental imports with mocked requests.
