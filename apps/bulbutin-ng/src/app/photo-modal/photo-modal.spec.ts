import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PhotoModal } from './photo-modal';
import { ImageFeed } from '../services/image-feed';

describe('PhotoModal', () => {
  let component: PhotoModal;
  let fixture: ComponentFixture<PhotoModal>;
  let feed: ImageFeed;
  let opener: HTMLButtonElement;
  const dialog = () => fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PhotoModal],
      providers: [provideRouter([])],
    }).compileComponents();
    feed = TestBed.inject(ImageFeed);
    opener = document.body.appendChild(document.createElement('button'));
    fixture = TestBed.createComponent(PhotoModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(async () => {
    feed.closeModal();
    await settle();
    opener.remove();
  });

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function openFirst() {
    opener.focus();
    feed.openModal(feed.images()[0].id);
    await settle();
  }

  it('should open as a modal dialog named after the place', async () => {
    await openFirst();
    expect(dialog().open).toBeTrue();
    expect(dialog().matches(':modal')).toBeTrue();
    expect(dialog().querySelector('#photo-place')?.textContent).toContain('Ketchikan');
  });

  it('should close and give focus back to what opened it', async () => {
    await openFirst();
    const closed = new Promise((resolve) =>
      dialog().addEventListener('close', resolve, { once: true }),
    );
    dialog().close();
    await closed;
    await settle();
    expect(feed.modalOpen()).toBeFalse();
    expect(document.activeElement).toBe(opener);
  });

  it('should step with the arrow keys and leave other shortcuts alone', async () => {
    await openFirst();
    const press = (init: KeyboardEventInit) =>
      dialog().dispatchEvent(new KeyboardEvent('keydown', init));
    press({ key: 'ArrowRight' });
    expect(feed.mapIndex()).toBe(1);
    press({ key: 'ArrowLeft' });
    expect(feed.mapIndex()).toBe(0);
    press({ key: 'ArrowRight', altKey: true });
    expect(feed.mapIndex()).toBe(0);
  });

  it('should swipe with one finger and ignore two', async () => {
    await openFirst();
    const at = (clientX: number, clientY = 200) => ({ clientX, clientY });
    const event = (touches: object[], changedTouches: object[]) =>
      ({ touches, changedTouches }) as unknown as TouchEvent;

    component.onTouchStart(event([at(300)], [at(300)]));
    component.onTouchEnd(event([], [at(100)]));
    expect(feed.mapIndex()).toBe(1);

    component.onTouchStart(event([at(300), at(100)], [at(300)]));
    component.onTouchEnd(event([], [at(100)]));
    expect(feed.mapIndex()).toBe(1);

    component.onTouchStart(event([at(300, 100)], [at(300, 100)]));
    component.onTouchEnd(event([], [at(230, 500)]));
    expect(feed.mapIndex()).toBe(1);
  });

  it('should stop looking for him when the photo changes', async () => {
    await openFirst();
    component.finding.set(true);
    component.nextImage();
    await settle();
    expect(component.finding()).toBeFalse();
  });
});
