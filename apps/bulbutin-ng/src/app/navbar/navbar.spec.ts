import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ImageFeed } from '../services/image-feed';
import { Navbar } from './navbar';

describe('Navbar', () => {
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
  });

  it('should link to the upload guide by name', () => {
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('.upload');
    expect(link.href).toBe(TestBed.inject(ImageFeed).uploadUrl);
    expect(link.textContent).toContain('Add a photo');
  });
});
