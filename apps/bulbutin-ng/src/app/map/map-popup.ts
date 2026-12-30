import mapboxgl from 'mapbox-gl';
import { ImageResult } from 'parse-photos/types';
import { Place } from '../../utils/place';

/**
 * The card above the selected point.
 *
 * It keeps the same elements from photo to photo, so keyboard focus survives stepping and the photo
 * view can hand focus back to the button that opened it. Styles are in styles/_mapbox.scss.
 */
export class MapPopup {
  private popup?: mapboxgl.Popup;
  private photo = document.createElement('button');
  private image = document.createElement('img');
  private name = document.createElement('p');
  private region = document.createElement('p');
  private details = document.createElement('p');
  private imageId = -1;

  constructor(openPhoto: (id: number) => void) {
    this.photo.type = 'button';
    this.photo.className = 'map-popup__photo';
    this.photo.append(this.image);
    this.photo.addEventListener('click', () => openPhoto(this.imageId));
    this.image.alt = '';
    this.name.className = 'map-popup__name';
    this.region.className = 'map-popup__detail';
    this.details.className = 'map-popup__detail';
  }

  get isOpen(): boolean {
    return !!this.popup;
  }

  get width(): number {
    return this.popup?.getElement()?.offsetWidth ?? 0;
  }

  get height(): number {
    return this.popup?.getElement()?.offsetHeight ?? 0;
  }

  show(map: mapboxgl.Map, image: ImageResult, place: Place, details: string[]) {
    this.imageId = image.id;
    this.photo.setAttribute('aria-label', `View photo: ${place.label}`);
    if (!this.image.src.endsWith(image.imageThumb)) {
      this.image.removeAttribute('src'); // Never leave the last photo above a new name
      this.image.src = image.imageThumb;
    }
    this.name.textContent = place.name;
    this.region.textContent = place.region;
    this.region.hidden = !place.region;
    this.details.replaceChildren(
      ...details.map((detail) => {
        const line = document.createElement('span');
        line.textContent = detail;
        return line;
      }),
    );

    if (!this.popup) {
      this.popup = this.create();
      this.popup.setLngLat([image.longitude, image.latitude]).addTo(map);
    } else {
      this.popup.setLngLat([image.longitude, image.latitude]);
    }
  }

  private create() {
    const text = document.createElement('div');
    text.className = 'map-popup__text';
    text.append(this.name, this.region, this.details);
    const content = document.createDocumentFragment();
    content.append(this.photo, text);

    const popup = new mapboxgl.Popup({
      maxWidth: 'none',
      className: 'map-popup',
      closeOnClick: false, // Keep popup open when navigating
      focusAfterOpen: false, // Focus stays on the control that chose the photo
      offset: 14,
      anchor: 'bottom',
    }).setDOMContent(content);
    popup.on('close', () => (this.popup = undefined));
    return popup;
  }
}
