import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Icon, IconName } from '../icon/icon';

@Component({
  selector: 'app-toolbar',
  imports: [Icon, RouterLink, RouterLinkActive],
  templateUrl: './toolbar.html',
  styleUrl: './toolbar.scss',
})
export class Toolbar {
  private router = inject(Router);

  protected tabs: { path: string; label: string; icon: IconName }[] = [
    { path: '/feed', label: 'Photos', icon: 'photos' },
    { path: '/map', label: 'Map', icon: 'pin' },
    { path: '/stats', label: 'Stats', icon: 'chart' },
  ];

  /** Sections remember their scroll position, so pressing the current tab is the way back to the top. */
  scrollToTop(path: string) {
    if (this.router.url === path) window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
