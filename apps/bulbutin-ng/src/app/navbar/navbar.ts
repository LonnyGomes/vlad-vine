import { afterNextRender, Component, inject, Injector } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { Gallery } from '../services/gallery';
import { ImageFeed } from '../services/image-feed';
import { Navigation } from '../services/navigation';

/** The site header. From tablet width up, and on phones held sideways, it also holds the tabs. */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink, Icon],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
  host: { '[class.pinned]': "gallery.section() === 'feed'" },
})
export class Navbar {
  private injector = inject(Injector);
  protected nav = inject(Navigation);
  protected gallery = inject(Gallery);
  protected uploadUrl = inject(ImageFeed).uploadUrl;

  protected toggleFilter(event: MouseEvent) {
    this.nav.filterOpen.update((open) => !open);
    // Keyboard and assistive clicks have no click count. A tap should not open the keyboard.
    if (event.detail === 0 && this.nav.filterOpen()) {
      afterNextRender(
        () => {
          const search = document.querySelector<HTMLInputElement>('#filters.open input');
          search?.focus({ preventScroll: true });
        },
        { injector: this.injector },
      );
    }
  }
}
