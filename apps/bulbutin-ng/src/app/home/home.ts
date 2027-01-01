import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  RouteConfigLoadStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import { Toolbar } from '../toolbar/toolbar';
import { Navbar } from '../navbar/navbar';
import { PhotoModal } from '../photo-modal/photo-modal';
import { Gallery, Section } from '../services/gallery';
import { DateFormatPipe } from '../pipes/date-format.pipe';

const SECTION_TITLES = { feed: 'Photos', map: 'Map', stats: 'Stats' };

@Component({
  selector: 'app-home',
  imports: [Toolbar, Navbar, RouterOutlet, PhotoModal],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected gallery = inject(Gallery);
  private router = inject(Router);
  private content = viewChild.required<ElementRef<HTMLElement>>('content');

  /** A page's code is still on its way. */
  protected loading = signal(false);
  protected failed = signal(false);
  private failedUrl = '/';

  private title = computed(() => {
    const photo = this.gallery.openPhoto();
    if (photo) return `${photo.place}, ${new DateFormatPipe().transform(photo, 'date')}`;
    const section = SECTION_TITLES[this.gallery.section()];
    return this.gallery.filtered() ? `${this.gallery.description()} · ${section}` : section;
  });

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.title()} · VladVine`));

    // Start a new page at its main landmark. Keep focus in surviving filters while typing
    // or choosing options. ScrollMemory and the photo dialog handle their own navigation.
    let lastSection: Section | undefined;
    let lastFilter = this.gallery.filter();
    afterRenderEffect(() => {
      const section = this.gallery.section();
      const filter = this.gallery.filter();
      const lostFocus = filter !== lastFilter && document.activeElement === document.body;
      if (lastSection && (section !== lastSection || lostFocus) && !this.gallery.openPhoto()) {
        this.content().nativeElement.focus({ preventScroll: true });
      }
      lastSection = section;
      lastFilter = filter;
    });

    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof RouteConfigLoadStart) this.loading.set(true);
      if (event instanceof NavigationEnd || event instanceof NavigationCancel) {
        this.loading.set(false);
        this.failed.set(false);
      }
      if (event instanceof NavigationError) {
        this.loading.set(false);
        this.failed.set(true);
        this.failedUrl = event.url;
      }
    });
  }

  protected retry() {
    this.failed.set(false);
    this.router.navigateByUrl(this.failedUrl);
  }

  /** A plain fragment link would resolve against `<base href>` and leave the page. */
  protected skipToContent(event: Event) {
    event.preventDefault();
    this.content().nativeElement.focus();
  }
}
