import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Navbar } from './navbar';

describe('Navbar', () => {
  const tabs = async (url: string) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'feed', component: Navbar },
          { path: 'map', component: Navbar },
          { path: 'stats', component: Navbar },
        ]),
      ],
    });
    const { fixture } = await RouterTestingHarness.create(url);
    const page = fixture.nativeElement as HTMLElement;
    return {
      page,
      links: [...page.querySelectorAll('.tab')].map((tab) => tab.getAttribute('href')),
    };
  };

  it('links to the upload guide', async () => {
    const { page } = await tabs('/feed');
    const link = page.querySelector<HTMLAnchorElement>('.upload')!;
    expect(link.href).toContain('UPLOAD.md');
    expect(link.textContent).toContain('Add a photo');
  });

  it('carries the filter to the map, and clears it from the current tab', async () => {
    const { links } = await tabs('/feed?place=FR');
    expect(links).toEqual(['/feed', '/map?place=FR', '/stats']);
  });
});
