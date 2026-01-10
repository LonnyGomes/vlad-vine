import { Component, HostListener, inject, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { ImageFeed } from '../services/image-feed';
import { ImageResult } from 'parse-photos';

@Component({
  selector: 'app-photo-modal',
  imports: [DateFormatPipe, DecimalPipe],
  templateUrl: './photo-modal.html',
  styleUrl: './photo-modal.scss',
})
export class PhotoModal {
  imageFeed = inject(ImageFeed);

  // Responsive behavior
  private windowWidth = signal(window.innerWidth);
  readonly isMobile = computed(() => this.windowWidth() < 768);

  // Swipe gesture tracking
  private touchStartX = 0;
  private touchEndX = 0;
  private minSwipeDistance = 50;

  // Get current photo
  get currentImage(): ImageResult | undefined {
    const index = this.imageFeed.mapIndex();
    return index >= 0 ? this.imageFeed.images()[index] : undefined;
  }

  @HostListener('window:resize')
  onResize() {
    this.windowWidth.set(window.innerWidth);
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyboard(event: KeyboardEvent) {
    if (!this.imageFeed.modalOpen()) return;

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        this.imageFeed.prevMapIndex();
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.imageFeed.nextMapIndex();
        break;
      case 'Escape':
        event.preventDefault();
        this.imageFeed.closeModal();
        break;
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

  onTouchStart(event: TouchEvent) {
    this.touchStartX = event.changedTouches[0].screenX;
  }

  onTouchEnd(event: TouchEvent) {
    this.touchEndX = event.changedTouches[0].screenX;
    this.handleSwipe();
  }

  private handleSwipe() {
    const diff = this.touchStartX - this.touchEndX;

    if (Math.abs(diff) > this.minSwipeDistance) {
      if (diff > 0) {
        // Swipe left → next photo
        this.imageFeed.nextMapIndex();
      } else {
        // Swipe right → previous photo
        this.imageFeed.prevMapIndex();
      }
    }
  }

  onBackdropClick(event: MouseEvent) {
    // Only close if clicking the backdrop itself, not the modal content
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }
}
