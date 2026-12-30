# How the importer resolves locations

For setup and commands, see [Importing photos](README.md#importing-photos). Google Geocoding runs during import. Angular reads saved metadata and uses Mapbox to display the map. The older [GeoNames implementation](src/geocoder.ts) is separate and has no automatic fallback or environment switch.

## What happens during an import

1. The CLI reads the saved catalog and scans the top level of `images/`. Each photo needs GPS coordinates and an EXIF capture time. Camera offsets take precedence. For a photo without an offset the importer can preserve its previous timestamp. A first import without an offset uses the machine's local time.
2. The importer hashes source files and checks the corresponding thumbnail. The first run builds a local cache and compares regenerated thumbnails with existing files. Subsequent runs skip EXIF extraction and thumbnail generation for unchanged files. A missing or damaged thumbnail is regenerated.
3. The importer reuses the catalog's exact longitude and latitude pairs, including previously unresolved points. It sends new coordinate pairs to Google sequentially and shares the result across photos at the same point. It does not send image files.
4. The importer sorts the catalog newest first, recalculates the route and statistics, and saves the catalog. It preserves IDs when adding photos. Removing photos can reassign IDs to keep them contiguous.

The ignored file `images/.import-cache.json` holds local fingerprints and records. Removing it forces a new scan. The saved catalog still supplies existing locations. A successful import updates the catalog even when some points have no known country. Review the changes before committing.

## How a label is chosen

A Plus Code can precede a named area. The [Google adapter](src/geocoder-online.ts) considers complete address candidates with a two-letter country code. It prefers a locality or postal town, then a sublocality, premise, county, state or country. Fields come from the same candidate. For example, a Plus Code followed by a county result can produce **Hoonah-Angoon Census Area, Alaska**.

An offshore Plus Code alone or a `ZERO_RESULTS` response produces `XX` with a neutral flag. The app excludes this placeholder from the country count. To retry unresolved points with the configured key, run from the repository root:

```sh
npm start -w parse-photos -- --retry-unknown
```

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Missing key or request denied | Check the package's local environment and access to the Geocoding API. Keep credentials out of Git and logs. |
| Timeout, rate limit or temporary server failure | The adapter makes at most three attempts per lookup. If the import fails, check connectivity and quota before retrying. |
| Missing GPS or capture time | Inspect the original photo. An export can strip EXIF data. |
| Conflicting thumbnail name | Give source files distinct stems, including when extensions differ. |
| Data appears in the catalog but photos are missing in Angular | Run `npm run cp:images` at the repository root, then rebuild or restart Angular. |

A failed lookup stops the CLI with a nonzero exit code before it replaces any thumbnails, cache or catalog. Completed files are replaced individually. The entire directory is not updated as one transaction.
