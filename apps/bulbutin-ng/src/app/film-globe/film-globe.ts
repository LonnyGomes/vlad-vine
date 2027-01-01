import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';
import { DateFormatPipe } from '../pipes/date-format.pipe';
import { Gallery, OPENED_HERE } from '../services/gallery';
import { ImageFeed, saveData } from '../services/image-feed';
import { Photo } from '../services/photo';
import { PrefetchPhoto } from '../services/prefetch-photo';
import { Sound } from '../services/sound';

/** What the globe looks like before anyone has touched it, for people who cannot see it. */
const OPENING =
  'On a desk by a window at dusk, blue Bulbutin sits inside a snow globe on a map beside a tiny ' +
  'suitcase. A dotted line curves up to a paper plane.';
/**
 * Where each shake lands, how many seconds into its clip the print on the stand has turned, and
 * what the clip shows.
 */
const STOPS = [
  {
    name: 'Paris',
    photo: 'IMG_1889',
    turned: 2.75,
    film:
      'The globe rocks and spins. Gold flecks settle around Bulbutin and a glowing Eiffel Tower ' +
      'as a photo pops upright beside the globe.',
  },
  {
    name: 'London',
    photo: 'IMG_9653',
    turned: 2.45,
    film:
      'The globe tips and spins again. A swirl of red and orange leaves reveals Bulbutin beside a ' +
      'red telephone box and a brick power station with four white chimneys. The photo changes.',
  },
  {
    name: 'Bahamas',
    photo: 'IMG_1470',
    turned: 2.55,
    film:
      'The spinning leaves turn into turquoise spray. Bulbutin sits in shallow water beside a ' +
      'tiny island with a palm tree. A new photo appears on the stand.',
  },
  {
    name: 'Alaska',
    photo: 'IMG_6023',
    turned: 2.55,
    film:
      'The globe spins and fills with snow. As the flakes fall, Bulbutin appears among snowy fir ' +
      'trees and pointed mountain peaks. The photo changes again.',
  },
  // Back on the map, and the stand is empty.
  {
    name: '',
    photo: '',
    turned: 2.55,
    film:
      'The globe rocks in a blizzard. The photo folds down, the mountains disappear and the snow ' +
      'clears, leaving Bulbutin on a map.',
  },
];
/** How long to wait for a clip before its picture stands in for it, in milliseconds. */
const PATIENCE = 8000;

// Exported by the film project: a clip per shake, and a picture of its last frame. Each clip starts
// on the frame after the one before it ends. Picture 0 is the globe before anyone has touched it.
const clip = (shake: number) => `/assets/film/shake-${shake}.mp4`;
const picture = (shake: number) => `/assets/film/shake-${shake}.webp`;
// Made by scripts/press-sound.py
const PRESS = '/assets/sounds/press.wav';

/** Kept while someone visits other pages. */
let muted = false;

/** A snow globe as the top of the page. Each shake takes him to another trip. */
@Component({
  selector: 'app-film-globe',
  imports: [DateFormatPipe, Icon, PrefetchPhoto, RouterLink],
  templateUrl: './film-globe.html',
  styleUrls: ['./film-globe.scss', './words.scss'],
  host: { '(window:load)': 'prepareEarly()' },
})
export class FilmGlobe {
  protected readonly gallery = inject(Gallery);
  protected readonly feed = inject(ImageFeed);
  protected readonly stats = this.feed.stats;
  protected readonly latest = this.feed.images[0];
  protected readonly openedHere = OPENED_HERE;
  protected readonly shakes = STOPS.length;
  protected readonly opening = OPENING;

  private readonly videos = viewChildren<ElementRef<HTMLVideoElement>>('video');
  private readonly shakeButton = viewChild.required<ElementRef<HTMLElement>>('shakeButton');
  private readonly soundButton = viewChild.required<ElementRef<HTMLElement>>('soundButton');

  private readonly stops = STOPS.map(({ name, photo: key, film }) => {
    const photo = this.feed.getImageByKey(key);
    if (!photo) return { name, film, photos: [] };
    const trip = this.feed.tripOf(photo);
    const others = trip.photos.filter(
      (other) => other !== photo && other.countryCode === photo.countryCode,
    );
    return { name, film, photo, trip, photos: [photo, ...others].slice(0, 3) };
  });

  /** The shake whose place is on show. Zero until the first one lands. */
  protected readonly turn = signal(0);
  private readonly next = computed(() => (this.turn() % STOPS.length) + 1);
  protected readonly stop = computed(() => (this.turn() ? this.stops[this.turn() - 1] : undefined));
  protected readonly prints = computed<Photo[]>(() => {
    const stop = this.stop();
    if (!stop) return [];
    return stop.photo ? stop.photos : this.stops.flatMap(({ photo }) => photo ?? []);
  });
  protected readonly still = computed(() => picture(this.turn()));

  /** A clip is playing. The globe is in the air for the first half of it, then things settle. */
  protected readonly moving = signal(false);
  protected readonly inTheAir = signal(false);
  /** Every stop has been shown, so the button offers to start over. */
  protected readonly over = computed(() => this.turn() === STOPS.length && !this.inTheAir());
  protected readonly muted = signal(muted);

  // Two players take turns. The one that played last keeps its final frame on screen until the
  // other one moves, so nothing flickers or jumps between shakes.
  protected readonly players = [0, 1];
  private player = 1;
  /** The shake whose clip is waiting on its first frame. */
  private cued = 0;
  protected readonly top = signal<number | undefined>(undefined);
  protected readonly under = signal<number | undefined>(undefined);
  protected readonly waiting = signal(false);

  /** For people who asked for less motion or less data, each shake is a picture. */
  protected readonly stillOnly =
    saveData() || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The button clicks when it is pressed. The globe itself makes no sound. */
  protected readonly sound = new Sound(PRESS);
  /** Clips that were fetched ahead, so that the globe moves as soon as it is shaken. */
  private readonly ready = new Map<number, string>();
  private patience?: number;

  constructor() {
    if (document.readyState === 'complete') this.prepareEarly();

    // Waits while someone looks at a photo.
    afterRenderEffect(() => {
      const looking = !!this.gallery.openPhoto();
      if (!this.moving()) return;
      if (looking) this.video().pause();
      else this.play();
    });

    inject(DestroyRef).onDestroy(() => {
      window.clearTimeout(this.patience);
      this.videos().forEach((video) => video.nativeElement.pause());
      this.sound.close();
      this.ready.forEach((url) => URL.revokeObjectURL(url));
    });
  }

  protected press() {
    if (!muted && !this.inTheAir()) void this.sound.play();
    this.shake();
  }

  protected shake() {
    if (this.inTheAir()) {
      this.play(); // in case the browser paused it
      return;
    }
    if (this.stillOnly) this.land();
    else this.lift();
  }

  private lift() {
    if (this.cued !== this.next()) {
      this.player = 1 - this.player;
      this.video().src = this.ready.get(this.next()) || clip(this.next());
    }
    this.cued = 0;
    this.under.set(undefined);
    this.inTheAir.set(true);
    this.moving.set(true);
    this.waiting.set(true);
    this.play();
    window.clearTimeout(this.patience);
    this.patience = window.setTimeout(() => this.waiting() && this.giveUp(this.player), PATIENCE);
  }

  /** Lets go of the globe, wherever it was dragged to. */
  protected release(globe: HTMLElement, event: PointerEvent) {
    if (globe.hasPointerCapture(event.pointerId)) this.shake();
  }

  protected toggleSound() {
    muted = !muted;
    this.muted.set(muted);
  }

  /** The new clip has its first frame, so it takes over from the old one. */
  protected takeOver(player: number) {
    if (player !== this.player || !this.waiting()) return;
    this.waiting.set(false);
    if (this.top() === player) return;
    this.under.set(this.top());
    this.top.set(player);
    this.videos()[1 - player].nativeElement.pause();
  }

  /**
   * Rests on the first frame of the first clip. Browsers show the same picture in a slightly
   * different shade as a video than as an image, and that must not happen during the shake.
   */
  protected rest(player: number) {
    if (this.cued && player === this.player && !this.moving()) this.top.set(player);
  }

  protected follow(player: number) {
    if (player !== this.player || !this.inTheAir()) return;
    if (this.video().currentTime >= STOPS[this.next() - 1].turned) this.land();
  }

  protected settle(player: number) {
    if (player !== this.player) return;
    if (this.inTheAir()) this.land();
    this.moving.set(false);
  }

  /** The clip did not load or may not play. The globe still lands, as a picture. */
  protected giveUp(player: number) {
    if (player !== this.player || !this.moving()) return;
    this.settle(player);
    this.waiting.set(false);
    this.top.set(undefined);
    this.under.set(undefined);
    this.video().pause();
  }

  /** Fetches the next clip when someone reaches for the globe. */
  protected prepare(shake = this.next()) {
    if (!muted) this.sound.prepare();
    if (this.stillOnly || this.ready.has(shake)) return;
    this.ready.set(shake, '');
    fetch(clip(shake))
      .then((response) => (response.ok ? response.blob() : Promise.reject()))
      .then((blob) => {
        this.ready.set(shake, URL.createObjectURL(blob));
        if (!this.turn() && !this.moving()) this.cue(shake);
      })
      .catch(() => this.ready.delete(shake));
  }

  private cue(shake: number) {
    this.cued = shake;
    this.player = 0;
    this.video().preload = 'auto';
    this.video().src = this.ready.get(shake)!;
  }

  /** Fetches the first clip once the page is done, unless the connection is slow. */
  protected prepareEarly() {
    const { connection } = navigator as Navigator & { connection?: { effectiveType?: string } };
    if (!/2g|3g/.test(connection?.effectiveType ?? '')) this.prepare();
  }

  /** Goes to the trip further down the page. */
  protected jump(event: MouseEvent, trip: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const heading = document.getElementById('trip-' + trip);
    if (!heading) return;
    event.preventDefault();
    heading.scrollIntoView({ block: 'start' });
    heading.querySelector('a')?.focus({ preventScroll: true });
  }

  private land() {
    this.inTheAir.set(false);
    this.turn.set(this.next());
    this.prepare();
    // The sound button is about to hide, and would take the keyboard's place on the page with it.
    if (this.over() && document.activeElement === this.soundButton().nativeElement) {
      this.shakeButton().nativeElement.focus({ preventScroll: true });
    }
  }

  private video() {
    return this.videos()[this.player].nativeElement;
  }

  private play() {
    const { player } = this;
    this.video()
      .play()
      .catch((error: DOMException) => {
        // An abort is only our own pause, or the next clip.
        if (error.name !== 'AbortError') this.giveUp(player);
      });
  }
}
