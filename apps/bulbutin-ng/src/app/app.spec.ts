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

  it('moves focus to the main landmark when switching sections', async () => {
    await open('/feed');
    const tab = page().querySelector<HTMLAnchorElement>('app-navbar a[href="/stats"]')!;
    tab.focus();
    await harness.navigateByUrl('/stats');
    expect(document.activeElement).toBe(page().querySelector('main'));
  });

  it('keeps one live result count through place, trip and clear without stealing focus', async () => {
    await open('/feed');
    const status = page().querySelector('app-image-card-feed [role="status"]')!;
    const feed = TestBed.inject(ImageFeed);
    const trip = feed.trips[0];
    const country = feed.countries[0];
    page().querySelector<HTMLButtonElement>('#filter-button')!.click();
    harness.detectChanges();
    const search = page().querySelector<HTMLInputElement>('input[type=search]')!;
    expect(document.activeElement).toBe(search);
    await harness.navigateByUrl(`/feed?place=${country.value}`);
    expect(status.textContent).toContain(`${country.label}: ${country.count} photos`);
    expect(document.activeElement).toBe(search);
    await harness.navigateByUrl(`/feed?trip=${trip.id}`);
    expect(status.textContent).toContain(trip.title);
    expect(status.textContent).toContain(`${trip.photos.length} photos`);
    page().querySelector<HTMLAnchorElement>('.back a')!.focus();
    await harness.navigateByUrl('/feed');
    expect(status.textContent).toContain(`${feed.images.length} photos`);
    expect(document.activeElement).toBe(page().querySelector('main'));
  });

  it('keeps arrow navigation working when paging removes the focused thumbnail', async () => {
    const photos = TestBed.inject(ImageFeed).images;
    await open(`/feed?photo=${photos[0].key}`);
    harness.fixture.autoDetectChanges();
    const thumbnail = page().querySelector<HTMLButtonElement>('dialog .trip button')!;
    // Karma can run in a narrow frame where the desktop strip is hidden.
    thumbnail.closest('ul')!.style.display = 'grid';
    thumbnail.focus();
    expect(document.activeElement).toBe(thumbnail);
    const arrow = async (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await harness.fixture.whenStable();
    };
    await arrow('ArrowLeft');
    expect(thumbnail.isConnected).toBeFalse();
    expect(document.activeElement).toBe(page().querySelector('[aria-label="Close photo"]'));
    await arrow('ArrowRight');
    expect(page().querySelector('#photo-title')?.textContent).toContain(photos[0].place);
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
