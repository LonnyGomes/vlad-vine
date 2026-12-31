# VladVine 🌍

> A travel photography visualization platform showcasing journeys across the globe

**VladVine**  is a monorepo project that tracks alustrius travels of Bulbutin, interactive visualizations. 

## 🎯 Project Vision

This monorepo is designed to implement the same travel visualization application across multiple modern frontend frameworks, starting with Angular. The goal is to explore different architectural approaches, performance characteristics, and developer experiences while maintaining feature parity. The application includes a dynamic range of interactions, including map visualization, charting, and image processing.

### Implemented Frameworks

- ✅ **Angular 20** - [`apps/bulbutin-ng`](./apps/bulbutin-ng) - *Current implementation*

### Planned Frameworks

- ⏳ **Vue** - Coming soon
- ⏳ **React** - Coming soon

## 🌟 Features

### Photo Processing & Metadata Extraction
- **EXIF Data Parsing**: Extracts GPS coordinates, altitude, timestamps, and camera information
- **Reverse Geocoding**: Converts coordinates to human-readable locations with country/state data
- **Smart Thumbnails**: Auto-generates optimized 600x600 WebP thumbnails
- **Distance Tracking**: Calculates total miles traveled using the Haversine formula
- **Country & State Analytics**: Automatic aggregation of visited locations

### Interactive Visualizations
- **3D Map View**: Mapbox GL JS with terrain, 3D perspective, and dynamic camera angles
  - Dashed route lines connecting photo locations
  - Interactive photo markers with popups
  - Dark mode support with custom map styles
- **Photo Feed**: Neumorphic-styled card grid with lazy loading
- **Statistics Dashboard**: 
  - Country distribution bar chart with emoji flags
  - US state distribution chart
  - Camera model donut chart with mobile table fallback
  - Altitude scatter chart (elevation over time)

### Progressive Web App (PWA)
- **iOS-Optimized**: Safe area insets, bounce scroll prevention, portrait orientation lock
- **Native-like UX**: Touch-friendly interactions, smooth animations
- **Neumorphic Design**: Subtle depth effects with light/dark mode support
- **Responsive**: Adaptive layouts for mobile, tablet, and desktop

## 📁 Repository Structure

```
bulbutin/
├── apps/
│   └── bulbutin-ng/          # Angular 20 implementation (VladVine)
│       ├── src/
│       │   ├── app/
│       │   │   ├── home/            # Landing page
│       │   │   ├── map/             # 3D Mapbox visualization
│       │   │   ├── image-card-feed/ # Photo grid view
│       │   │   ├── stats/           # Analytics dashboard
│       │   │   ├── services/        # Image data service
│       │   │   └── ...
│       │   ├── assets/              # Static images & data
│       │   └── styles.scss          # Global styles
│       └── public/                  # Static assets
│
└── packages/
    └── parse-photos/         # Shared photo processing library
        ├── src/
        │   ├── utils.ts      # Core EXIF extraction & processing
        │   ├── geocoder-online.ts # Google reverse geocoding
        │   ├── shared.ts     # Browser-friendly exports
        │   └── models.ts     # TypeScript interfaces
        └── images/           # Originals and generated thumbnails
```

## 🚀 Getting Started

### Prerequisites

- **Node.js** 22 (the deployment version)
- **npm** 9.x or higher
- **Mapbox Access Token** - [Sign up for free](https://account.mapbox.com/auth/signup/)

### Quick Start (Angular Implementation)

1. **Clone the repository**
   ```bash
   git clone https://github.com/LonnyGomes/bulbutin.git
   cd bulbutin
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure Mapbox** following the [Angular environment guide](apps/bulbutin-ng/ENVIRONMENT_SETUP.md).

4. **Start the development server**
   ```bash
   npm start -w bulbutin-ng
   ```
   Navigate to http://localhost:4200/.

### Processing Your Own Photos

The existing catalog works without a Google key. To add photos, follow the [photo importer setup](packages/parse-photos/README.md#importing-photos). The importer uses the Google Geocoding API for new locations.

After placing GPS-tagged originals in `packages/parse-photos/images/`, run these commands from the repository root.

```sh
npm start -w parse-photos && npm run cp:images
```

The first command updates the catalog and thumbnails. The second copies the catalog assets into Angular and generates auto-oriented WebP display copies with a 1440 or 2400 pixel long edge. It leaves the originals untouched. See [how geocoding works](packages/parse-photos/GEOCODER.md) for caching, retries and unresolved locations.

## 🛠️ Technology Stack

### Frontend (Angular)
- **Angular 20**: Standalone components, signals, computed properties
- **Mapbox GL JS 3.x**: 3D terrain visualization with custom styling
- **Highcharts 12.x**: Data visualization charts
- **TypeScript**: Strict mode with full type safety
- **SCSS**: Custom properties for theming

### Data Processing
- **exifr**: EXIF metadata extraction
- **sharp**: Image thumbnail generation (WebP)
- **Google Geocoding API** for new photo locations
- **emoji-flags**: Country flag emojis

### Build & Deploy
- **Angular CLI**: Development server and build optimization
- **Netlify**: Serverless deployment with environment variables

## 📊 Data Flow

```
Photo Collection
    ↓
EXIF Extraction (GPS, altitude, timestamp, camera)
    ↓
Reverse Geocoding (location names, flags)
    ↓
GeoJSON Generation (points & routes)
    ↓
Statistics Calculation (distances, aggregations)
    ↓
images.json (static data bundle)
    ↓
Angular App (visualization layer)
```

## 🎨 Design Philosophy

- **Neumorphic UI**: Soft shadows and highlights create subtle depth without harsh borders
- **Mobile-First**: Touch-optimized with iOS safe areas and orientation locking
- **Dark Mode**: System preference detection with custom Mapbox styles
- **Data-Driven**: All visualizations dynamically generated from photo metadata

## 📝 Development Guidelines

See individual framework implementation READMEs for specific guidelines:
- [Angular Guidelines](./apps/bulbutin-ng/AGENTS.md)

## 🤝 Contributing

Contributions are welcome! Whether you want to:
- Add a photo
- Add a new framework implementation
- Improve existing visualizations
- Fix bugs or enhance features
- Improve documentation

Please open an issue or pull request.

## 📄 License

This project is licensed under the MIT License - see individual package LICENSE files for details.

---

**Built with ❤️ by [Lonny Gomes](https://github.com/LonnyGomes)**

*Follow Bulbutin's adventures at [vladvine.lonnygomes.com](https://vladvine.lonnygomes.com)*
