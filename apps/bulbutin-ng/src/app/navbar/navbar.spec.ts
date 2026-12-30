import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Navbar } from './navbar';

describe('Navbar', () => {
  let component: Navbar;
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should name every destination', () => {
    const links = Array.from<HTMLAnchorElement>(fixture.nativeElement.querySelectorAll('nav a'));
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Photos', 'Map', 'Stats']);
  });

  it('should link to the upload guide', () => {
    const upload = fixture.nativeElement.querySelector('.upload') as HTMLAnchorElement;
    expect(upload.href).toContain('UPLOAD.md');
    expect(upload.getAttribute('aria-label')).toContain('Add a photo');
  });
});
