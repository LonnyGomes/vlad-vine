import {
  cropAround,
  letterSign,
  linePath,
  photoRows,
  portraitCrop,
  spotInFullPhoto,
} from './layout';
import { textWidth } from './lettering';

describe('layout', () => {
  describe('cropAround', () => {
    it('should keep him in frame when a square is cropped tall', () => {
      const crop = cropAround({ x: 0.95, y: 0.6, r: 0.05 }, 0.75);
      expect(crop.posX).toBeCloseTo(100);
      expect(crop.dot!.x).toBeGreaterThan(0.5);
      expect(crop.dot!.x).toBeLessThan(1);
    });

    it('should centre a photo nobody has measured', () => {
      const crop = cropAround(null, 1.3);
      expect([crop.posX, crop.posY, crop.dot]).toEqual([50, 50, null]);
    });

    it('should not draw a dot when the thumbnail cut him off', () => {
      expect(cropAround({ x: -0.3, y: 0.5, r: 0.08 }, 1).dot).toBeNull();
    });
  });

  it('should map a spot from the square thumbnail to the full photo', () => {
    expect(spotInFullPhoto({ x: 0, y: 0.4, r: 0.1 }, 2)).toEqual({ x: 0.25, y: 0.4, r: 0.05 });
    expect(spotInFullPhoto({ x: 0.3, y: 1, r: 0.1 }, 0.5)).toEqual({ x: 0.3, y: 0.75, r: 0.1 });
  });

  it('should place every photo in a row, whatever the count', () => {
    for (const wide of [true, false]) {
      for (let count = 1; count <= 40; count++) {
        const rows = photoRows(count, wide);
        expect(rows.flat().length).toBe(count);
        // A lone photo at the end of a wide block would tower over the rest
        if (wide && count > 1) expect(rows.every((row) => row.length > 1)).toBeTrue();
      }
    }
  });

  describe('letterSign', () => {
    const names = [
      "L'Arc de Triomphe de l'Etoile",
      'Hoonah-Angoon Census Area',
      'Paris',
      'Ketchikan',
    ];

    it('should never need to break a word', () => {
      for (const name of names) {
        for (const width of [162, 217, 300, 700]) {
          const { size, stretch } = letterSign(name, width, 112, 3);
          for (const word of name.split(/\s+|(?<=-)/)) {
            expect(textWidth(word, stretch) * size).toBeLessThanOrEqual(width);
          }
        }
      }
    });

    it('should squeeze long names before shrinking them', () => {
      const short = letterSign('Paris', 300, 60);
      const long = letterSign('Fredericksburg', 300, 60);
      expect(long.stretch).toBeLessThan(short.stretch);
    });
  });

  it('should measure accented letters like plain ones', () => {
    expect(textWidth('Panthéon', 100)).toBe(textWidth('Pantheon', 100));
  });

  it('should draw the line from the last distance to this one', () => {
    expect(linePath(20, 300, 80, 30)).toMatch(/^M20 0.*V80$/);
    expect(linePath(20, 24, 80, 30)).toBe('M20 0C20 40 24 40 24 80');
  });

  it('should limit how far a portrait zooms in', () => {
    expect(portraitCrop({ x: 0.5, y: 0.5, r: 0.01 }, 0.3, 3)).toEqual({
      size: '300%',
      position: '50% 50%',
    });
    expect(portraitCrop(null, 0.3).size).toBe('cover');
  });
});
