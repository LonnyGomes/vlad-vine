import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Toolbar } from './toolbar';

describe('Toolbar', () => {
  let fixture: ComponentFixture<Toolbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Toolbar],
      providers: [provideRouter([{ path: '**', children: [] }])],
    }).compileComponents();

    fixture = TestBed.createComponent(Toolbar);
    fixture.detectChanges();
  });

  it('should name every section', () => {
    const links: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Photos', 'Map', 'Stats']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/feed', '/map', '/stats']);
  });

  it('should mark the current section', async () => {
    await TestBed.inject(Router).navigateByUrl('/map');
    await fixture.whenStable();
    fixture.detectChanges();
    const current = fixture.nativeElement.querySelectorAll('[aria-current="page"]');
    expect(current.length).toBe(1);
    expect(current[0].textContent).toContain('Map');
  });
});
