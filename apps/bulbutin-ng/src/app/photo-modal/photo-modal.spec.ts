import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ImageFeed } from '../services/image-feed';
import { PhotoModal } from './photo-modal';

describe('PhotoModal', () => {
  let fixture: ComponentFixture<PhotoModal>;
  let feed: ImageFeed;
  let dialog: HTMLDialogElement;
  let trigger: HTMLButtonElement;

  const press = async (key: string, init: KeyboardEventInit = {}) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key, ...init }));
    await fixture.whenStable();
  };
  const touch = (x: number, y: number) =>
    new Touch({ identifier: 1, target: dialog, screenX: x, screenY: y, clientX: x, clientY: y });
  const drag = (from: Touch[], to: Touch) => {
    const stage = dialog.querySelector('.stage')!;
    stage.dispatchEvent(new TouchEvent('touchstart', { touches: from, changedTouches: from }));
    stage.dispatchEvent(new TouchEvent('touchend', { changedTouches: [to] }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhotoModal],
      providers: [provideRouter([])],
    }).compileComponents();

    trigger = document.body.appendChild(document.createElement('button'));
    trigger.focus();

    feed = TestBed.inject(ImageFeed);
    fixture = TestBed.createComponent(PhotoModal);
    fixture.autoDetectChanges();
    dialog = fixture.nativeElement.querySelector('dialog');
    feed.openModal(feed.images()[5].id);
    await fixture.whenStable();
  });

  afterEach(async () => {
    feed.closeModal();
    await fixture.whenStable();
    trigger.remove();
  });

  it('should open as a modal dialog named after the place, with focus inside', () => {
    expect(dialog.matches(':modal')).toBeTrue();
    const title = document.getElementById(dialog.getAttribute('aria-labelledby')!);
    expect(feed.images()[5].formattedName).toContain(title!.textContent!);
    expect(dialog.contains(document.activeElement)).toBeTrue();
  });

  it('should step with the arrow keys and close with Escape, returning focus', async () => {
    await press('ArrowRight');
    expect(feed.mapIndex()).toBe(6);
    await press('ArrowLeft');
    await press('ArrowLeft');
    expect(feed.mapIndex()).toBe(4);
    await press('Escape');
    expect(feed.modalOpen()).toBeFalse();
    expect(dialog.open).toBeFalse();
    expect(document.activeElement).toBe(trigger);
  });

  it('should leave browser shortcuts such as Alt+Left alone', async () => {
    await press('ArrowLeft', { altKey: true });
    expect(feed.mapIndex()).toBe(5);
  });

  it('should step on a horizontal swipe only', () => {
    drag([touch(300, 200)], touch(100, 220));
    expect(feed.mapIndex()).toBe(6);
    drag([touch(200, 100)], touch(260, 400));
    expect(feed.mapIndex()).toBe(6);
  });

  it('should not step on a two-finger gesture', () => {
    drag([touch(300, 200), touch(100, 200)], touch(50, 200));
    expect(feed.mapIndex()).toBe(5);
  });
});
