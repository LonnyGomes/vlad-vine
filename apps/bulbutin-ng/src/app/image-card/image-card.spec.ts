import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ImageCard } from './image-card';
import { ImageFeed } from '../services/image-feed';

describe('ImageCard', () => {
  let component: ImageCard;
  let fixture: ComponentFixture<ImageCard>;
  let feed: ImageFeed;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ImageCard] }).compileComponents();

    feed = TestBed.inject(ImageFeed);
    fixture = TestBed.createComponent(ImageCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('image', feed.images()[5]);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load the thumbnail, not the original', () => {
    const src = fixture.nativeElement.querySelector('img').getAttribute('src');
    expect(src).toBe(feed.images()[5].imageThumb);
  });

  it('should open its photo', () => {
    fixture.nativeElement.querySelector('button').click();
    expect(feed.modalOpen()).toBeTrue();
    expect(feed.current()?.id).toBe(feed.images()[5].id);
  });

  it('should include the printed altitude in its name, and only when there is one', () => {
    const [high, none] = [
      feed.images().find((image) => image.altitude != null && image.altitude > 1000)!,
      feed.images().find((image) => image.altitude == null)!,
    ];
    fixture.componentRef.setInput('image', high);
    expect(component.label()).toContain(`${Math.round(high.altitude!).toLocaleString('en-US')} ft`);
    fixture.componentRef.setInput('image', none);
    expect(component.label()).not.toContain('alt.');
  });

  it('should keep its label away from his face', () => {
    // Juneau: he sits low and left on the totem pole
    expect(component.corner()).toBe('top right');
  });
});
