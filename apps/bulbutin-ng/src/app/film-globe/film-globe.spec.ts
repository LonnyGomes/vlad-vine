import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ImageFeed } from '../services/image-feed';
import { Sound } from '../services/sound';
import { FilmGlobe } from './film-globe';

describe('FilmGlobe', () => {
  let fixture: ComponentFixture<FilmGlobe>;
  let hero: HTMLElement;
  /** The player that was started last. */
  let video: HTMLVideoElement;
  let play: jasmine.Spy;
  let sound: jasmine.Spy;

  function open({ reduced = false } = {}) {
    spyOn(window, 'matchMedia').and.returnValue({ matches: reduced } as MediaQueryList);
    spyOn(window, 'fetch').and.rejectWith(new Error('offline'));
    sound = spyOn(Sound.prototype, 'play').and.resolveTo();
    TestBed.configureTestingModule({ imports: [FilmGlobe], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(FilmGlobe);
    fixture.detectChanges();
    hero = fixture.nativeElement;
    video = hero.querySelector('video')!;
    play = spyOn(HTMLMediaElement.prototype, 'play').and.callFake(function (
      this: HTMLVideoElement,
    ) {
      video = this;
      return Promise.resolve();
    });
  }

  const title = () => hero.querySelector('h1')!.textContent!.replace(/\s+/g, ' ').trim();
  const still = () => hero.querySelector('.film img')!.getAttribute('src');
  const print = () => hero.querySelector('.print');

  function click(selector: string) {
    hero.querySelector<HTMLElement>(selector)!.click();
    fixture.detectChanges();
  }

  function at(seconds: number) {
    Object.defineProperty(video, 'currentTime', { value: seconds, configurable: true });
    video.dispatchEvent(new Event('timeupdate'));
    fixture.detectChanges();
  }

  function happens(event: string) {
    video.dispatchEvent(new Event(event));
    fixture.detectChanges();
  }

  it('introduces him, and links to the last sighting and the stats', () => {
    open();
    const { images, stats } = TestBed.inject(ImageFeed);
    expect(title()).toBe('Meet Bulbutin.');
    const sighting = hero.querySelector('.sighting')!;
    expect(sighting.textContent).toContain(images[0].place);
    expect(sighting.getAttribute('href')).toContain(`photo=${images[0].key}`);
    const counts = hero.querySelector('.counts')!;
    expect(counts.textContent).toContain(`${stats.totals.images} photos`);
    expect(counts.getAttribute('href')).toBe('/stats');
  });

  it('plays nothing until someone shakes the globe', () => {
    open();
    expect(video.hasAttribute('src')).toBeFalse();
    expect(play).not.toHaveBeenCalled();
    click('.shake');
    expect(play).toHaveBeenCalled();
  });

  it('names the place only once the globe has landed', () => {
    open();
    click('.shake');
    expect(video.src).toContain('shake-1.mp4');
    at(1);
    expect(title()).toBe('Meet Bulbutin.');
    expect(print()).toBeNull();

    at(2.8);
    expect(title()).toContain('Paris.');
    expect(print()!.getAttribute('href')).toContain('photo=IMG_1889');
    expect(hero.querySelectorAll('.slot a').length).toBe(4);
  });

  it('tells what each clip shows once it lands', () => {
    open();
    const status = () => hero.querySelector('[role=status]')!.textContent!.replace(/\s+/g, ' ');
    expect(hero.querySelector('.film img')!.getAttribute('alt')).toContain('paper plane');
    click('.shake');
    at(1);
    expect(status().trim()).toBe('');
    at(2.8);
    expect(status()).toContain('glowing Eiffel Tower');
    expect(status()).toContain('The globe lands in Paris, France.');
  });

  it('ignores a second click while the globe is in the air', () => {
    open();
    click('.shake');
    at(1);
    click('.shake');
    expect(video.src).toContain('shake-1.mp4');
    at(2.8);
    click('.shake');
    expect(video.src).toContain('shake-2.mp4');
  });

  it('skips the video layers and the invisible print during a shake', () => {
    open();
    for (const player of hero.querySelectorAll('video')) {
      expect(player.getAttribute('tabindex')).toBe('-1');
    }
    click('.shake');
    happens('ended');
    click('.shake');
    expect(print()!.hasAttribute('inert')).toBeTrue();
    happens('ended');
    expect(print()!.hasAttribute('inert')).toBeFalse();
  });

  it('ends on the empty stand, which asks for a photo, and can start again', () => {
    open();
    for (let shake = 1; shake <= 5; shake++) {
      click('.shake');
      expect(video.src).toContain(`shake-${shake}.mp4`);
      happens('ended');
    }
    expect(title()).toBe('Where next?');
    expect(print()!.getAttribute('href')).toBe(TestBed.inject(ImageFeed).uploadUrl);
    click('.shake');
    expect(video.src).toContain('shake-1.mp4');
  });

  it('offers a replay after the last shake, without the sound button', () => {
    open({ reduced: true });
    const button = hero.querySelector<HTMLElement>('.shake')!;
    const sound = hero.querySelector<HTMLElement>('.sound')!;
    const label = () => button.querySelector('.face:not([aria-hidden])')!.textContent!.trim();
    const shown = () => getComputedStyle(sound).visibility === 'visible';
    for (const element of hero.querySelectorAll<HTMLElement>('.shake, .face, .sound')) {
      element.style.transition = 'none';
    }
    expect(label()).toBe('Shake the globe');
    for (let shake = 1; shake <= 4; shake++) {
      click('.shake');
      expect(label()).toBe('Shake again');
      expect(shown()).toBeTrue();
    }
    const width = button.offsetWidth;
    sound.focus();
    click('.shake');
    expect(label()).toBe('Replay');
    expect(shown()).toBeFalse();
    expect(document.activeElement).toBe(button);
    expect(button.offsetWidth).toBeLessThan(width);

    click('.shake');
    expect(title()).toContain('Paris.');
    expect(label()).toBe('Shake again');
    expect(shown()).toBeTrue();
    expect(button.offsetWidth).toBe(width);
  });

  // Safari leaves the words where they were when a headline of another height replaces them.
  it('keeps every headline and the row below it the same height', () => {
    open({ reduced: true });
    for (const width of ['1440px', '390px', '320px']) {
      hero.style.width = width;
      const heights = () =>
        ['.title', 'h1', '.slot'].map(
          (part) => hero.querySelector<HTMLElement>(part)!.offsetHeight,
        );
      const first = heights();
      for (let shake = 1; shake <= 5; shake++) {
        click('.shake');
        expect(heights()).withContext(`${title()} at ${width}`).toEqual(first);
      }
    }
  });

  it('shows a picture of each stop for people who asked for less motion', () => {
    open({ reduced: true });
    for (const [index, place] of ['Paris', 'London', 'Bahamas', 'Alaska', 'Where'].entries()) {
      click('.shake');
      expect(title()).toContain(place);
      expect(still()).toContain(`shake-${index + 1}.webp`);
    }
    expect(hero.querySelector('video')!.hasAttribute('src')).toBeFalse();
    expect(window.fetch).not.toHaveBeenCalledWith(jasmine.stringContaining('.mp4'));
  });

  it('still lands when a clip does not load', () => {
    open();
    click('.shake');
    happens('error');
    expect(title()).toContain('Paris.');
    expect(still()).toContain('shake-1.webp');
  });

  it('rests on the first frame of the first clip, and plays on from it', async () => {
    open();
    const tick = () => new Promise((resolve) => setTimeout(resolve, 50));
    await tick(); // the early fetch fails
    (window.fetch as jasmine.Spy).and.callFake(async () => new Response(new Blob()));
    hero.querySelector('.shake')!.dispatchEvent(new Event('focus'));
    await tick();
    const first = hero.querySelector('video')!;
    expect(first.src).toContain('blob:');
    first.dispatchEvent(new Event('loadeddata'));
    fixture.detectChanges();
    expect(first.className).toBe('top');
    expect(play).not.toHaveBeenCalled();

    click('.shake');
    expect(video).toBe(first);
    expect(first.className).toBe('top');
  });

  it('keeps the old clip on screen until the next one moves', () => {
    open();
    const shown = () => [...hero.querySelectorAll('video.top, video.under')];
    click('.shake');
    expect(shown()).toEqual([]);
    happens('playing');
    happens('ended');
    const first = video;
    expect(shown()).toEqual([first]);

    click('.shake');
    expect(video).not.toBe(first);
    expect(shown()).toEqual([first]);
    happens('playing');
    expect(first.className).toBe('under');
    expect(video.className).toBe('top');
  });

  it('clicks when the button is pressed, unless the sound is off', () => {
    open();
    const button = hero.querySelector('.sound')!;
    expect(button.getAttribute('aria-label')).toBe('Turn sound off');
    click('.shake');
    click('.shake'); // does nothing while the globe is in the air
    expect(sound).toHaveBeenCalledTimes(1);

    happens('ended');
    click('.sound');
    expect(button.getAttribute('aria-label')).toBe('Turn sound on');
    click('.shake');
    expect(sound).toHaveBeenCalledTimes(1);
    click('.sound');
  });

  it('makes no sound when someone shakes the globe itself', () => {
    open();
    const globe = hero.querySelector<HTMLElement>('.globe')!;
    spyOn(globe, 'hasPointerCapture').and.returnValue(true);
    globe.dispatchEvent(new PointerEvent('pointerup'));
    expect(play).toHaveBeenCalled();
    expect(sound).not.toHaveBeenCalled();
  });
});
