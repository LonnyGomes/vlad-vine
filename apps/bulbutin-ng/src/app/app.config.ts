import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // `ScrollMemory` decides when to scroll; this only makes the router record positions.
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'disabled' })),
  ],
};
