import { TestBed } from '@angular/core/testing';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';
import { ImageFeed } from './services/image-feed';
import { ScrollMemory } from './services/scroll-memory';

describe('App', () => {
  let harness: RouterTestingHarness;
  const page = () => harness.fixture.nativeElement as HTMLElement;
  const open = async (url: string) => {
    harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'disabled' })),
      ],
    });
  });

  it('should create the app', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
    expect(TestBed.inject(ScrollMemory)).toBeTruthy();
  });

  it('shows every photo on the feed, with three named destinations', async () => {
    await open('/');
    const feed = TestBed.inject(ImageFeed);
    expect(page().querySelectorAll('app-image-card').length).toBe(feed.images.length);
    expect(page().querySelectorAll('app-trip-section').length).toBe(feed.trips.length);
    const tabs = [...page().querySelectorAll('app-toolbar a')];
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Photos', 'Map', 'Stats']);
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
  });

  it('opens a shared photo, and focuses its card on close', async () => {
    const photo = TestBed.inject(ImageFeed).images[40];
    await open(`/feed?photo=${photo.key}`);
    const dialog = page().querySelector('dialog')!;
    expect(dialog.open).toBeTrue();
    expect(dialog.querySelector('h2')?.textContent).toContain(photo.place);

    dialog.querySelector<HTMLButtonElement>('[aria-label="Close photo"]')!.click();
    await harness.fixture.whenStable();
    expect(dialog.open).toBeFalse();
    expect(document.activeElement?.getAttribute('data-photo')).toBe(photo.key);
  });

  it('explains an empty result and offers somewhere to go', async () => {
    await open('/feed?q=atlantis');
    expect(page().querySelectorAll('app-image-card').length).toBe(0);
    expect(page().querySelector('.empty')?.textContent).toContain('No photos match');
    expect(page().querySelectorAll('.empty a').length).toBeGreaterThan(0);
  });

  it('says when a photo link leads nowhere', async () => {
    await open('/feed?photo=nope');
    expect(page().querySelector('.notice')?.textContent).toContain('does not match');
  });
});
