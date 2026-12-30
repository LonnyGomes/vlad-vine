import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ImageFeed } from '../services/image-feed';
import { Home } from './home';

@Component({ template: '<div style="height: 4000px"></div>' })
class TallPage {}

describe('Home', () => {
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: Home,
            children: [
              { path: 'feed', component: TallPage },
              { path: 'stats', component: TallPage },
            ],
          },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create('/feed');
    router = TestBed.inject(Router);
  });

  afterEach(() => window.scrollTo(0, 0));

  it('should create', () => {
    expect(harness.routeNativeElement?.querySelector('main')).not.toBeNull();
  });

  it('should start a new section at the top and return to the old place', async () => {
    window.scrollTo({ top: 1200, behavior: 'instant' });

    await router.navigateByUrl('/stats');
    harness.detectChanges();
    expect(window.scrollY).toBe(0);

    await router.navigateByUrl('/feed');
    harness.detectChanges();
    expect(window.scrollY).toBe(1200);
  });

  it('should close the photo view when the section changes', async () => {
    const feed = TestBed.inject(ImageFeed);
    feed.openModal(feed.images()[0].id);
    harness.detectChanges();

    await router.navigateByUrl('/stats');

    expect(feed.modalOpen()).toBeFalse();
  });
});
