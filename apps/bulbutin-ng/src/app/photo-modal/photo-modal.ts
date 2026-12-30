import { DecimalPipe } from '@angular/common';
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
import { RouterLink } from '@angular/router';
import { placeOf } from '../../utils/place';
import { Icon } from '../icon/icon';
import { Pager } from '../pager/pager';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { ImageFeed } from '../services/image-feed';

const MIN_SWIPE_DISTANCE = 50;

@Component({
  selector: 'app-photo-modal',
  imports: [DateFormatPipe, DecimalPipe, Icon, Pager, RouterLink],
  templateUrl: './photo-modal.html',
  styleUrl: './photo-modal.scss',
  host: { '(document:keydown)': 'handleKeyboard($event)' },
})
export class PhotoModal {
  imageFeed = inject(ImageFeed);
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly currentImage = computed(() =>
    this.imageFeed.modalOpen() ? this.imageFeed.images()[this.imageFeed.mapIndex()] : undefined,
  );
  protected place = computed(() => {
    const image = this.currentImage();
    return image && placeOf(image);
  });

  /** Ids of the photo whose full-size file has arrived, or could not be loaded. */
  protected loadedId = signal(-1);
  protected failedId = signal(-1);

  private trigger: HTMLElement | null = null;
  private touchStart: { x: number; y: number } | null = null;

  constructor() {
    // After rendering, so the dialog has its close button to put focus on when it opens.
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      const open = !!this.currentImage();
      if (open && !dialog.open) {
        this.trigger = document.activeElement as HTMLElement | null;
        dialog.showModal();
      } else if (!open && dialog.open) {
        dialog.close();
        this.trigger?.focus({ preventScroll: true });
        this.trigger = null;
      }
    });

    // Fetch the neighbours' thumbnails so stepping always has something to show at once.
    effect(() => {
      if (!this.currentImage()) return;
      const images = this.imageFeed.images();
      const index = this.imageFeed.mapIndex();
      for (const step of [1, images.length - 1]) {
        new Image().src = images[(index + step) % images.length].imageThumb;
      }
    });
  }

  handleKeyboard(event: KeyboardEvent) {
    if (!this.imageFeed.modalOpen() || event.altKey || event.ctrlKey || event.metaKey) return;

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        this.prevImage();
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.nextImage();
        break;
      case 'Escape':
        event.preventDefault();
        this.closeModal();
        break;
      case 'Tab':
        this.keepFocusInside(event);
        break;
    }
  }

  /** A modal dialog makes the page inert, but Tab could still leave for the browser's own controls. */
  private keepFocusInside(event: KeyboardEvent) {
    const controls = this.dialog().nativeElement.querySelectorAll<HTMLElement>('button, a[href]');
    const first = controls[0];
    const last = controls[controls.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === this.dialog().nativeElement)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  closeModal() {
    this.imageFeed.closeModal();
  }

  /** Android's back gesture and other platform ways of dismissing a dialog. */
  onCancel(event: Event) {
    event.preventDefault();
    this.closeModal();
  }

  prevImage() {
    this.imageFeed.prevMapIndex();
  }

  nextImage() {
    this.imageFeed.nextMapIndex();
  }

  onTouchStart(event: TouchEvent) {
    // Two fingers are a pinch, and one finger on a zoomed page is panning it.
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.05;
    const { screenX: x, screenY: y } = event.touches[0];
    this.touchStart = event.touches.length === 1 && !zoomed ? { x, y } : null;
  }

  onTouchEnd(event: TouchEvent) {
    if (!this.touchStart) return;
    const { screenX, screenY } = event.changedTouches[0];
    const dx = screenX - this.touchStart.x;
    const dy = screenY - this.touchStart.y;
    this.touchStart = null;

    if (Math.abs(dx) > MIN_SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        this.nextImage();
      } else {
        this.prevImage();
      }
    }
  }

  /** Closes on the empty space around the photo, not on the photo itself. */
  onBackdropClick(event: MouseEvent) {
    if (event.target === event.currentTarget) this.closeModal();
  }
}
