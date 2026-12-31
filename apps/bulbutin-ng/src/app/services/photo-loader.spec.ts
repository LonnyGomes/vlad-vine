import { TestBed } from '@angular/core/testing';
import { makePhoto } from '../../testing/photos';
import { neighbours, PhotoLoader } from './photo-loader';

describe('PhotoLoader', () => {
  /** Stands in for the browser's images, so each test decides when a download ends. */
  class FakeImage {
    src = '';
    fetchPriority = 'auto';
    naturalWidth = 0;
    naturalHeight = 0;
    onload = () => {};
    onerror = () => {};
    decode = () => Promise.resolve();
    removeAttribute = () => (this.src = '');
    async arrive(width = 300, height = 400) {
      [this.naturalWidth, this.naturalHeight] = [width, height];
      this.onload();
      await Promise.resolve();
    }
  }

  const [a, b, c, d] = ['01', '02', '03', '04'].map((day) => makePhoto(`2025-01-${day}T12:00`));
  const RealImage = window.Image;
  let started: FakeImage[];
  let loader: PhotoLoader;
  const loading = () => started.filter((image) => image.src).map((image) => image.src);
  const last = () => started[started.length - 1];

  beforeEach(() => {
    started = [];
    window.Image = class extends FakeImage {
      constructor() {
        super();
        started.push(this);
      }
    } as unknown as typeof Image;
    loader = TestBed.inject(PhotoLoader);
  });
  afterEach(() => {
    loader.stop();
    window.Image = RealImage;
  });

  it('promotes an intent prefetch without duplicating or interrupting the open photo', async () => {
    loader.prefetch(a);
    expect(last().fetchPriority).toBe('low');
    loader.show(a, [b]);
    expect(last().fetchPriority).toBe('high');
    loader.prefetch(c);
    expect(started.length).toBe(1);
    await last().arrive();
    expect(loading()).toEqual([a.image, b.image]);
    expect(last().fetchPriority).toBe('low');
  });

  it('cancels obsolete speculation when a different photo opens', () => {
    loader.prefetch(a);
    loader.show(b);
    expect(loading()).toEqual([b.image]);
  });

  it('loads the shown photo first and the next ones after it, one at a time', async () => {
    loader.show(a, [b, c]);
    expect(loading()).toEqual([a.image]);
    await last().arrive();
    expect(loader.state(a)).toBe('loaded');
    expect(loading()).toEqual([a.image, b.image]);
    await last().arrive();
    expect(loading()).toEqual([a.image, b.image, c.image]);
  });

  it('stops a download when the visitor moves on, but keeps one they moved to', async () => {
    loader.show(a, [b]);
    loader.show(b, [c, a]);
    expect(loading()).toEqual([b.image]);
    await last().arrive();
    expect(loading()).toEqual([b.image, c.image]);
    loader.show(c, [d, b]);
    expect(loading()).toEqual([b.image, c.image]);
  });

  it('does not load a photo twice', async () => {
    loader.show(a);
    await last().arrive();
    loader.show(b);
    await last().arrive();
    loader.show(a);
    expect(loader.state(a)).toBe('loaded');
    expect(started.length).toBe(2);
  });

  it('reports a failure, and asks under a new address when trying again', async () => {
    loader.show(a);
    last().onerror();
    expect(loader.state(a)).toBe('failed');
    loader.retry(a);
    expect(loader.state(a)).toBe('loading');
    expect(last().src).toBe(`${a.image}?retry=1`);
    await last().arrive();
    expect(loader.source(a)).toBe(`${a.image}?retry=1`);
  });

  it('learns the shape of a photo', async () => {
    loader.show(a);
    expect(loader.ratio(a)).toBeCloseTo(4 / 3);
    await last().arrive(300, 400);
    expect(loader.ratio(a)).toBeCloseTo(3 / 4);
  });

  it('picks neighbours in the direction of travel, around the ends of the list', () => {
    expect(neighbours([a, b, c, d], 0, [1, -1, 2])).toEqual([b, d, c]);
    expect(neighbours([a, b, c, d], 3, [1, -1, 2], -1)).toEqual([c, a, b]);
    expect(neighbours([a, b], 0, [1, -1, 2])).toEqual([b]);
    expect(neighbours([a], 0, [1, -1, 2])).toEqual([]);
  });
});
