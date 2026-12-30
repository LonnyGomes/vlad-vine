import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { Navigation } from '../services/navigation';

/** The tab bar at the bottom of the screen on phones held upright. */
@Component({
  selector: 'app-toolbar',
  imports: [RouterLink, Icon],
  templateUrl: './toolbar.html',
  styleUrl: './toolbar.scss',
})
export class Toolbar {
  protected nav = inject(Navigation);
}
