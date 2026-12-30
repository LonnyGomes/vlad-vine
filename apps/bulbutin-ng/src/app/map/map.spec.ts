import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Map } from './map';
import { ImageFeed } from '../services/image-feed';

// The test environment has no Mapbox token, so nothing here touches the network
describe('Map', () => {
  let component: Map;
  let fixture: ComponentFixture<Map>;
  let feed: ImageFeed;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Map] }).compileComponents();

    feed = TestBed.inject(ImageFeed);
    fixture = TestBed.createComponent(Map);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should say so when the map cannot load, and still step through photos', () => {
    expect(component.status()).toBe('failed');
    expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
      'didn’t load',
    );
    component.next();
    fixture.detectChanges();
    expect(feed.mapIndex()).toBe(0);
    expect(fixture.nativeElement.querySelector('.card h2').textContent).toContain('Ketchikan');
  });

  it('should open the selected photo and let go of it again', () => {
    component.next();
    component.open();
    expect(feed.modalOpen()).toBeTrue();
    component.showAll();
    expect(feed.mapIndex()).toBe(-1);
  });
});
