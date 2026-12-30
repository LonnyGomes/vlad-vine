import {
  afterNextRender,
  Component,
  ElementRef,
  inject,
  Injector,
  OnDestroy,
  viewChild,
} from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { Subscription } from 'rxjs';
import { Navbar } from '../navbar/navbar';
import { PhotoModal } from '../photo-modal/photo-modal';
import { ImageFeed } from '../services/image-feed';
import { Toolbar } from '../toolbar/toolbar';

@Component({
  selector: 'app-home',
  imports: [Toolbar, Navbar, RouterOutlet, PhotoModal],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnDestroy {
  private router = inject(Router);
  private injector = inject(Injector);
  private imageFeed = inject(ImageFeed);
  private main = viewChild.required<ElementRef<HTMLElement>>('main');
  private routerSub: Subscription;

  /** Each section keeps its own place, so visiting the map does not lose your spot in the feed. */
  private scrollPositions = new Map<string, number>();
  private currentUrl = this.router.url;

  constructor() {
    this.routerSub = this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.scrollPositions.set(this.currentUrl, window.scrollY);
        this.imageFeed.closeModal();
      } else if (event instanceof NavigationEnd) {
        if (event.urlAfterRedirects === this.currentUrl) return;
        this.currentUrl = event.urlAfterRedirects;
        const top = this.scrollPositions.get(this.currentUrl) ?? 0;
        afterNextRender(
          () => {
            window.scrollTo({ top, behavior: 'instant' });
            // The link that led here may have gone with the old page.
            if (document.activeElement === document.body) this.focusMain();
          },
          { injector: this.injector },
        );
      }
    });
  }

  focusMain() {
    this.main().nativeElement.focus({ preventScroll: true });
  }

  ngOnDestroy(): void {
    this.routerSub.unsubscribe();
  }
}
