import { Routes } from '@angular/router';
import { Home } from './home/home';
import { ImageCardFeed } from './image-card-feed/image-card-feed';

export const routes: Routes = [
  {
    path: '',
    component: Home,
    children: [
      { path: '', redirectTo: 'feed', pathMatch: 'full' },
      { path: 'feed', component: ImageCardFeed, title: 'VladVine - Bulbutin travels' },
      // Mapbox and Highcharts are large, so they load with the page that needs them
      {
        path: 'map',
        loadComponent: () => import('./map/map').then((m) => m.Map),
        title: 'Map - VladVine',
      },
      {
        path: 'stats',
        loadComponent: () => import('./stats/stats').then((m) => m.Stats),
        title: 'Stats - VladVine',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
