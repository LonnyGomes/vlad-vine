import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  untracked,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { DateFormatPipe, DateRangePipe } from '../pipes/date-format.pipe';
import { Gallery } from '../services/gallery';
import { ImageFeed, saveData } from '../services/image-feed';
import { describePhoto, formatCoordinates, Photo, plural } from '../services/photo';
import { neighbours, PhotoLoader, preloadThumbnails } from '../services/photo-loader';

const MIN_SWIPE = 50;
const MAX_SIBLINGS = 12;
/** Relative to the open photo, in the order they load. */
const PRELOAD_PHOTOS = [1, -1, 2];
const PRELOAD_THUMBNAILS = [1, -1, 2, -2, 3, 4];

/** One photo, full screen, over whichever page opened it. The address says which photo. */
@Component({
  selector: 'app-photo-modal',
  imports: [DateFormatPipe, DateRangePipe, DecimalPipe, Icon, RouterLink],
  templateUrl: './photo-modal.html',
  styleUrl: './photo-modal.scss',
})
export class PhotoModal {
  protected gallery = inject(Gallery);
  protected loader = inject(PhotoLoader);
  private feed = inject(ImageFeed);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  /** Takes focus when the photo closes into a different page from the one that opened it. */
  returnTo = input.required<HTMLElement>();

  protected photo = this.gallery.openPhoto;
  protected trip = computed(() => {
    const photo = this.photo();
    return photo && this.feed.tripOf(photo);
  });
  /** Photos from the same trip, around this one. */
  protected siblings = computed(() => {
    const photos = this.trip()?.photos ?? [];
    const index = photos.indexOf(this.photo()!);
    const last = Math.max(0, photos.length - MAX_SIBLINGS);
    const from = Math.min(Math.max(0, index - MAX_SIBLINGS / 2), last);
    return photos.slice(from, from + MAX_SIBLINGS);
  });
  protected coordinates = computed(() => {
    const photo = this.photo();
    return photo ? formatCoordinates(photo.latitude, photo.longitude) : '';
  });
  protected describe = describePhoto;
  protected count = (n: number) => plural(n, 'photo');

  protected copied = linkedSignal({ source: this.photo, computation: () => false });
  protected manualLink = linkedSignal({ source: this.photo, computation: () => '' });

  private trigger?: HTMLElement;
  private openedFrom = '';
  private lastKey = '';
  private direction: 1 | -1 = 1;
  private touchStart?: { x: number; y: number };

  constructor() {
    afterRenderEffect(() => {
      const photo = this.photo();
      const dialog = this.dialog().nativeElement;
      if (photo) {
        this.lastKey = photo.key;
        if (!dialog.open) {
          const focused = document.activeElement;
          this.trigger =
            focused instanceof HTMLElement && focused !== document.body ? focused : undefined;
          this.openedFrom = this.page();
          dialog.showModal();
        } else if (!dialog.contains(document.activeElement)) {
          // Paging can remove the focused thumbnail when the trip or its visible slice changes.
          this.closeButton().nativeElement.focus();
        }
        untracked(() => this.load(photo));
      } else if (dialog.open) {
        this.loader.stop();
        this.direction = 1;
        dialog.close();
        this.restoreFocus();
      }
    });
  }

  private page = () => JSON.stringify([this.gallery.section(), this.gallery.filter()]);

  private restoreFocus() {
    if (this.page() !== this.openedFrom) {
      this.returnTo().focus({ preventScroll: true });
    } else if (this.trigger?.isConnected && this.trigger !== this.returnTo()) {
      this.trigger.focus({ preventScroll: true });
    } else {
      // Opened from a shared link: continue from this photo's own place in the feed.
      const card = document.querySelector<HTMLElement>(
        `[data-photo="${CSS.escape(this.lastKey)}"]`,
      );
      card?.scrollIntoView({ block: 'center' });
      (card ?? this.returnTo()).focus({ preventScroll: true });
    }
  }

  private load(photo: Photo) {
    const around = (offsets: number[]) =>
      neighbours(this.gallery.sequence(), this.gallery.openIndex(), offsets, this.direction);
    const conserve = saveData();
    this.loader.show(photo, conserve ? [] : around(PRELOAD_PHOTOS));
    if (!conserve) preloadThumbnails(around(PRELOAD_THUMBNAILS));
  }

  protected retry(photo: Photo) {
    this.loader.retry(photo);
    // The button disappears, and the arrow keys only work with focus inside the dialog.
    this.dialog().nativeElement.querySelector<HTMLElement>('.details')?.focus();
  }

  protected step(offset: 1 | -1) {
    this.direction = offset;
    this.gallery.step(offset);
  }

  protected onCancel(event: Event) {
    event.preventDefault();
    this.gallery.close();
  }

  /** Browsers may close a dialog without asking first, for example on a second Escape. */
  protected onDialogClose() {
    if (this.photo()) this.gallery.close();
  }

  protected onKeydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === 'ArrowLeft') this.step(-1);
    else if (event.key === 'ArrowRight') this.step(1);
    else if (event.key === 'Tab') return this.keepFocusInside(event);
    else return;
    event.preventDefault();
  }

  private keepFocusInside(event: KeyboardEvent) {
    const controls = [
      ...this.dialog().nativeElement.querySelectorAll<HTMLElement>('a[href], button, input'),
    ].filter((control) => control.checkVisibility());
    const edge = event.shiftKey ? controls[0] : controls[controls.length - 1];
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? controls[controls.length - 1] : controls[0]).focus();
  }

  protected onTouchStart(event: TouchEvent) {
    // A second finger, or a zoomed page, means pinching or panning rather than swiping.
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.05;
    const { clientX: x, clientY: y } = event.touches[0];
    this.touchStart = event.touches.length === 1 && !zoomed ? { x, y } : undefined;
  }

  protected onTouchEnd(event: TouchEvent) {
    if (!this.touchStart) return;
    const { clientX, clientY } = event.changedTouches[0];
    const x = clientX - this.touchStart.x;
    const y = clientY - this.touchStart.y;
    this.touchStart = undefined;
    if (Math.abs(x) < MIN_SWIPE || Math.abs(x) < Math.abs(y)) return;
    this.step(x < 0 ? 1 : -1);
  }

  /** The system share sheet on touch devices, the clipboard elsewhere. */
  protected async share(photo: Photo) {
    const url = this.gallery.shareUrl(this.gallery.photoParams(photo));
    this.copied.set(false);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: `VladVine: ${photo.place}`, url });
        return;
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      this.copied.set(true);
    } catch {
      this.manualLink.set(url);
    }
  }

  protected selectAll(event: Event) {
    (event.target as HTMLInputElement).select();
  }
}
