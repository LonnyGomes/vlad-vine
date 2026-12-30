import {
  Component,
  ElementRef,
  HostListener,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { ImageFeed } from '../services/image-feed';
import { colourOf, placeOf, ratioOf, spotOf } from '../services/journey';
import { letterSign, spotInFullPhoto } from '../services/layout';

const MIN_SWIPE = 50;

@Component({
  selector: 'app-photo-modal',
  imports: [DateFormatPipe, DecimalPipe],
  templateUrl: './photo-modal.html',
  styleUrl: './photo-modal.scss',
})
export class PhotoModal {
  imageFeed = inject(ImageFeed);
  private router = inject(Router);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  private windowWidth = signal(window.innerWidth);
  private windowHeight = signal(window.innerHeight);
  private opener: HTMLElement | null = null;
  private openerId = -1;
  touch: { x: number; y: number } | null = null;

  readonly image = this.imageFeed.current;
  readonly total = computed(() => this.imageFeed.images().length);
  readonly position = computed(() => this.imageFeed.mapIndex() + 1);
  readonly loaded = signal(false);
  readonly failed = signal(false);
  readonly tries = signal(0);
  readonly finding = signal(false);
  private measuredRatio = signal<number | null>(null);

  readonly place = computed(() => {
    const image = this.image();
    return image ? placeOf(image) : { title: '', region: '', flag: '', full: '' };
  });
  readonly colour = computed(() => {
    const image = this.image();
    // The stop's colour, so stepping through one place keeps the same light
    return (image && this.imageFeed.stopOf(image)?.colour) ?? colourOf([]);
  });
  readonly ratio = computed(() => {
    const image = this.image();
    return this.measuredRatio() ?? (image ? ratioOf(image) : null) ?? 1;
  });
  readonly spot = computed(() => {
    const image = this.image();
    const spot = image ? spotOf(image) : null;
    return spot ? spotInFullPhoto(spot, this.ratio()) : null;
  });
  readonly reach = computed(() => (this.image()?.distance ?? 0) / this.imageFeed.furthest());
  readonly sign = computed(() => {
    const width = this.windowWidth();
    const panel =
      width >= 1000 ? Math.max(300, width * 0.28) - 64 : width >= 700 ? 224 : width - 32;
    const flat = width >= 700 && this.windowHeight() < 480;
    return letterSign(this.place().title, panel, flat ? 26 : width >= 1000 ? 76 : 40, 3);
  });

  constructor() {
    const injector = inject(Injector);
    effect(() => {
      const open = this.imageFeed.modalOpen();
      // Wait for the photo to be in the dialog, so it opens with its name announced
      afterNextRender(() => this.sync(open), { injector });
    });

    // The strip where the page's scrollbar was belongs to the page, so it has to match
    effect(() => {
      const { h, c } = this.colour();
      const root = document.documentElement.style;
      root.setProperty('--h', String(h));
      root.setProperty('--c', String(c));
    });

    effect(() => {
      this.image();
      this.loaded.set(false);
      this.failed.set(false);
      this.finding.set(false);
      this.measuredRatio.set(null);
      if (untracked(this.imageFeed.modalOpen)) this.preloadNeighbours();
    });
  }

  @HostListener('window:resize')
  onResize() {
    this.windowWidth.set(window.innerWidth);
    this.windowHeight.set(window.innerHeight);
  }

  onKeydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.prevImage();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.nextImage();
    }
  }

  closeModal() {
    this.imageFeed.closeModal();
  }

  prevImage() {
    this.imageFeed.prevMapIndex();
  }

  nextImage() {
    this.imageFeed.nextMapIndex();
  }

  retry() {
    this.failed.set(false);
    this.tries.update((count) => count + 1);
  }

  showOnMap() {
    // The map follows the selected photo, which is this one
    this.opener = null;
    this.openerId = -1;
    this.imageFeed.closeModal();
    this.router.navigate(['/map']);
  }

  onLoad(event: Event) {
    const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
    if (naturalWidth && naturalHeight) this.measuredRatio.set(naturalWidth / naturalHeight);
    this.loaded.set(true);
  }

  /** Ring diameter as a share of the photo's width: never tight, never a speck. */
  ringSize(radius: number): number {
    return Math.max(radius * 2.5, 0.13) * 100;
  }

  onTouchStart(event: TouchEvent) {
    // Two fingers are a pinch, and one finger on a zoomed page is a pan. Leave both alone.
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.05;
    this.touch =
      event.touches.length === 1 && !zoomed
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : null;
  }

  onTouchEnd(event: TouchEvent) {
    if (!this.touch || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - this.touch.x;
    const dy = event.changedTouches[0].clientY - this.touch.y;
    this.touch = null;
    if (Math.abs(dx) < MIN_SWIPE || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    if (dx < 0) this.nextImage();
    else this.prevImage();
  }

  private sync(open: boolean) {
    const dialog = this.dialog().nativeElement;
    const root = document.documentElement;
    // Hiding a scrollbar that takes up room would shift the page and lose the reader's place
    if (open) root.classList.toggle('keep-gutter', window.innerWidth > root.clientWidth);
    root.classList.toggle('photo-open', open);
    if (!open) root.classList.remove('keep-gutter');
    if (open && !dialog.open) {
      this.opener = document.activeElement as HTMLElement | null;
      this.openerId = this.image()?.id ?? -1;
      dialog.showModal();
    } else if (!open) {
      if (dialog.open) dialog.close();
      this.returnFocus();
    }
  }

  /** Back to what opened the photo, or to its tile if that has been redrawn since. */
  private returnFocus() {
    const target =
      this.opener?.isConnected && this.opener !== document.body
        ? this.opener
        : document.querySelector<HTMLElement>(`[data-photo-id="${this.openerId}"]`);
    this.opener = null;
    this.openerId = -1;
    target?.focus({ preventScroll: true });
  }

  private preloadNeighbours() {
    const images = this.imageFeed.images();
    const index = untracked(this.imageFeed.mapIndex);
    for (const step of [1, -1]) {
      const neighbour = images[(index + step + images.length) % images.length];
      if (neighbour) new Image().src = neighbour.imageThumb;
    }
  }
}
