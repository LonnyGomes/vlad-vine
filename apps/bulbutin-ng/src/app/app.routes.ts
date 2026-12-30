import { Routes } from '@angular/router';
import { Home } from './home/home';
import { ImageCardFeed } from './image-card-feed/image-card-feed';

export const routes: Routes = [
  {
    path: '',
    component: Home,
    children: [
      { path: '', redirectTo: 'feed', pathMatch: 'full' },
      { path: 'feed', component: ImageCardFeed },
      // Mapbox and Highcharts are large, so they load only when someone opens these pages.
      { path: 'map', loadComponent: () => import('./map/map').then((m) => m.Map) },
      { path: 'stats', loadComponent: () => import('./stats/stats').then((m) => m.Stats) },
    ],
  },
  { path: '**', redirectTo: '' },
];
