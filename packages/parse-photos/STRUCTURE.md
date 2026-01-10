# parse-photos Module Structure

## Files Overview

### Core Library Files
- **`src/models.ts`** - All TypeScript type definitions
- **`src/data.ts`** - Data access functions (load/save images.json)
- **`src/lib.ts`** - Main export file that re-exports everything
- **`src/utils.ts`** - Image processing utilities
- **`src/geocoder.ts`** - Geocoding functionality
- **`src/index.ts`** - CLI entry point for processing images

### Type Declaration Files
- **`src/emoji-flags.d.ts`** - Type definitions for emoji-flags package
- **`src/local-reverse-geocoder.d.ts`** - Type definitions for local-reverse-geocoder package

### Documentation
- **`README.md`** - Main package documentation
- **`MONOREPO.md`** - Guide for using in a monorepo
- **`examples/usage.ts`** - Code examples

## Export Structure

```
parse-photos (main)
├── Types: ImageResult, ImageDataResults, CountryInfo, AltitudeStats
├── Data: loadImageData(), saveImageData(), getImagesJsonPath()
└── Utils: processImages(), calcTotalCountries(), calcTotalUSStates(), calcAltitudes()

parse-photos/types
└── Types only (no runtime code)

parse-photos/data
└── Data access functions only
```

## Usage in Monorepo

### From package.json
```json
{
  "dependencies": {
    "parse-photos": "workspace:*"
  }
}
```

### In TypeScript/JavaScript
```typescript
// Get all exports
import { loadImageData, type ImageResult } from 'parse-photos';

// Get specific subpaths
import type { ImageResult } from 'parse-photos/types';
import { loadImageData } from 'parse-photos/data';
```

## Data Flow

1. **Processing Images** (CLI)
   - Run: `npm start` or `npm run watch`
   - Reads: `images/` directory
   - Outputs: `images.json`

2. **Accessing Data** (Library)
   - Import: `loadImageData()` from other packages
   - Returns: Parsed `ImageDataResults` with revived Date objects
   - Access: All images, country totals, US states, altitude stats

## Built Artifacts

After running `npm run build`:
- **`dist/`** - Compiled JavaScript + type definitions + source maps
- **`dist/lib.js`** - Main entry point
- **`dist/lib.d.ts`** - TypeScript definitions
- All other modules compiled individually

## Package Distribution

The `files` field in package.json includes:
- `dist/` - All compiled code and types
- `images.json` - Processed image data (shared across monorepo)
