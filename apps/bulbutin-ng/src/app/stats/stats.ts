import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { AltitudeChart } from '../altitude-chart/altitude-chart';
import { RankChart } from '../rank-chart/rank-chart';
import { ImageFeed } from '../services/image-feed';
import { TimeChart } from '../time-chart/time-chart';

@Component({
  selector: 'app-stats',
  imports: [AltitudeChart, DecimalPipe, RankChart, TimeChart],
  templateUrl: './stats.html',
  styleUrl: './stats.scss',
})
export class Stats {
  protected feed = inject(ImageFeed);
  protected readonly stats = this.feed.stats;
}
