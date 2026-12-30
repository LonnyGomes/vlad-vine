import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('should create the app', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('should open on the feed', async () => {
    const harness = await RouterTestingHarness.create('/');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('2,723 miles');
  });

  for (const [path, selector] of [
    ['/feed', 'app-image-card-feed'],
    ['/map', 'app-map'],
    ['/stats', 'app-stats'],
  ]) {
    it(`should serve ${path}`, async () => {
      const harness = await RouterTestingHarness.create(path);
      expect(harness.routeNativeElement?.querySelector(selector)).toBeTruthy();
    });
  }
});
