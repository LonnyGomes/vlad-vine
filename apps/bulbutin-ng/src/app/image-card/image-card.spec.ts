import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ImageFeed } from '../services/image-feed';
import { ImageCard } from './image-card';

describe('ImageCard', () => {
  let fixture: ComponentFixture<ImageCard>;
  let element: HTMLElement;
  let feed: ImageFeed;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImageCard],
      providers: [provideRouter([{ path: '**', children: [] }])],
    }).compileComponents();

    feed = TestBed.inject(ImageFeed);
    fixture = TestBed.createComponent(ImageCard);
    fixture.componentRef.setInput('image', feed.images()[1]);
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  it('should load the thumbnail, not the original', () => {
    expect(element.querySelector('img')?.src).toContain(feed.images()[1].imageThumb);
  });

  it('should open the photo from its button', () => {
    element.querySelector<HTMLButtonElement>('button.photo')!.click();
    expect(feed.modalOpen()).toBeTrue();
    expect(feed.mapIndex()).toBe(1);
  });

  it('should select the photo for the map from its place link', () => {
    element.querySelector<HTMLAnchorElement>('a.place')!.click();
    expect(feed.modalOpen()).toBeFalse();
    expect(feed.mapIndex()).toBe(1);
  });

  it('should show coordinates instead of a blank flag for an unknown place', () => {
    const unknown = feed.images().find((image) => image.countryCode === 'XX')!;
    fixture.componentRef.setInput('image', unknown);
    fixture.detectChanges();
    expect(element.querySelector('.name')?.textContent).toBe('Unknown place');
    expect(element.querySelector('.region')?.textContent).toMatch(/^\d+\.\d\d° N, \d+\.\d\d° W$/);
    expect(element.querySelector('.flag app-icon')).not.toBeNull();
  });
});
