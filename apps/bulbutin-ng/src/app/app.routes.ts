import { Routes } from '@angular/router';
import { Home } from './home/home';
import { ImageCardFeed } from './image-card-feed/image-card-feed';

export const routes: Routes = [
  {
    path: '',
    component: Home,
    children: [
      { path: '', redirectTo: 'feed', pathMatch: 'full' },
      { path: 'feed', title: 'VladVine - Bulbutin Travels', component: ImageCardFeed },
      // Mapbox and Highcharts are large, so they load after the feed instead of before it.
      {
        path: 'map',
        title: 'Map - VladVine',
        loadComponent: () => import('./map/map').then((m) => m.Map),
      },
      {
        path: 'stats',
        title: 'Stats - VladVine',
        loadComponent: () => import('./stats/stats').then((m) => m.Stats),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
