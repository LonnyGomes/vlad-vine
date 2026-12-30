import { ComponentFixture, TestBed } from '@angular/core/testing';
import mapboxgl from 'mapbox-gl';
import { ImageFeed } from '../services/image-feed';
import { Map } from './map';

describe('Map', () => {
  let fixture: ComponentFixture<Map>;

  // Tests never reach Mapbox: its constructor fails the way it does without WebGL.
  beforeEach(async () => {
    spyOn(mapboxgl, 'Map').and.throwError('no map in tests');
    await TestBed.configureTestingModule({ imports: [Map] }).compileComponents();
    fixture = TestBed.createComponent(Map);
    fixture.detectChanges();
  });

  it('should say so when the map cannot start', () => {
    fixture.detectChanges();
    expect(fixture.componentInstance.status()).toBe('failed');
    expect(fixture.nativeElement.textContent).toContain('The map could not be loaded.');
  });

  it('should step through the photos', () => {
    const feed = TestBed.inject(ImageFeed);
    fixture.componentInstance.next();
    expect(feed.mapIndex()).toBe(0);
    fixture.componentInstance.prev();
    expect(feed.mapIndex()).toBe(feed.images().length - 1);
  });

  it('should expose the terrain control as a named switch', () => {
    const control: HTMLButtonElement = fixture.nativeElement.querySelector('[role="switch"]');
    expect(control.getAttribute('aria-label')).toBe('3D terrain');
    expect(control.getAttribute('aria-checked')).toBe('false');
  });
});
