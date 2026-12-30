import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { makePhoto, unnamed } from '../../testing/photos';
import { Photo } from '../services/photo';
import { ImageCard } from './image-card';

describe('ImageCard', () => {
  let fixture: ComponentFixture<ImageCard>;
  const render = (photo: Photo) => {
    TestBed.configureTestingModule({ imports: [ImageCard], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(ImageCard);
    fixture.componentRef.setInput('image', photo);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('uses the small image and names its links', () => {
    const photo = makePhoto('2024-05-01T12:00:00', { altitude: 100 });
    const card = render(photo);
    expect(card.querySelector('img')?.getAttribute('src')).toBe(photo.imageThumb);
    expect(card.querySelector('.open')?.getAttribute('aria-label')).toContain('Paris, France');
    expect(card.querySelector('.locate')?.getAttribute('href')).toContain('/map?at=');
    expect(card.textContent).toContain('100 ft altitude');
  });

  it('shows no flag for an unnamed location', () => {
    const card = render(makePhoto('2024-05-01T12:00:00', unnamed));
    expect(card.querySelector('.flag')).toBeNull();
    expect(card.textContent).toContain('Unnamed location');
  });

  it('says so when the image fails', () => {
    const card = render(makePhoto('2024-05-01T12:00:00'));
    card.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(card.querySelector('.missing')?.textContent).toContain('did not load');
  });
});
