import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ImageCardFeed } from './image-card-feed';

describe('ImageCardFeed', () => {
  let component: ImageCardFeed;
  let fixture: ComponentFixture<ImageCardFeed>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImageCardFeed],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(ImageCardFeed);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show every photo once, as a button', () => {
    const tiles = fixture.nativeElement.querySelectorAll('button[data-photo-id]');
    expect(tiles.length).toBe(component.totals().images);
    const ids = new Set(Array.from<HTMLElement>(tiles).map((tile) => tile.dataset['photoId']));
    expect(ids.size).toBe(tiles.length);
  });

  it('should give every year link a target', () => {
    expect(component.years().length).toBeGreaterThan(0);
    for (const year of component.years()) {
      expect(fixture.nativeElement.querySelector(`#y${year}`)).toBeTruthy();
    }
  });
});
