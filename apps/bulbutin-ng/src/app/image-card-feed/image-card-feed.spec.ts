import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ImageFeed } from '../services/image-feed';
import { ImageCardFeed } from './image-card-feed';

describe('ImageCardFeed', () => {
  it('should show a card for every photo', async () => {
    await TestBed.configureTestingModule({
      imports: [ImageCardFeed],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(ImageCardFeed);
    fixture.detectChanges();

    const total = TestBed.inject(ImageFeed).images().length;
    expect(fixture.nativeElement.querySelectorAll('app-image-card').length).toBe(total);
    expect(fixture.nativeElement.querySelector('header').textContent).toContain(`${total} photos`);
  });
});
