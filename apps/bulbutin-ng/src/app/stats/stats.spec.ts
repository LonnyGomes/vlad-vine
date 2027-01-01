import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ImageFeed } from '../services/image-feed';
import { Stats } from './stats';

describe('Stats', () => {
  let fixture: ComponentFixture<Stats>;
  let page: HTMLElement;
  let feed: ImageFeed;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Stats],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(Stats);
    page = fixture.nativeElement;
    feed = TestBed.inject(ImageFeed);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  it('shows the totals', () => {
    const totals = page.querySelector('.totals')!.textContent!;
    expect(totals).toContain(Math.round(feed.stats.distanceTraveled).toLocaleString('en-US'));
    expect(totals).toContain(String(feed.stats.totals.countries));
  });

  it('links every country, state and camera to its photos', () => {
    const links = [...page.querySelectorAll<HTMLAnchorElement>('app-rank-chart a')];
    expect(links.length).toBe(feed.countries.length + feed.states.length + feed.cameras.length);
    expect(links[0].getAttribute('href')).toBe(`/feed?place=${feed.countries[0].value}`);
  });

  it('labels each bar with its own count', () => {
    const chart = page.querySelector('app-rank-chart')!;
    const labels = [...chart.querySelectorAll('.highcharts-data-label')];
    expect(labels.map((label) => label.textContent)).toEqual(
      feed.countries.map((country) => String(country.count)),
    );
  });

  it('draws all five charts', () => {
    expect(page.querySelectorAll('.highcharts-root').length).toBe(5);
  });

  it('links each recorded altitude to its photo, oldest first', () => {
    const list = page.querySelector<HTMLDetailsElement>('app-altitude-chart details')!;
    const photos = feed.images.filter((photo) => photo.altitude != null).reverse();
    expect(list.open).toBeFalse();
    list.querySelector('summary')!.click();
    expect(list.open).toBeTrue();
    const links = [...list.querySelectorAll('a')];
    expect(links.length).toBe(photos.length);
    links.forEach((link, i) => {
      expect(new URL(link.href).searchParams.get('photo')).toBe(photos[i].key);
      expect(link.textContent).toContain(photos[i].place);
      expect(link.textContent).toContain('ft');
    });
  });
});
