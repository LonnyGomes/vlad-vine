/**
 * Advance widths of Anybody at weight 800, in thousandths of an em, at its narrowest (50%) and
 * widest (150%). Widths in between are a straight line, so text can be fitted without measuring
 * the page. Regenerate if the display font changes.
 */
const CHARACTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz '-.°,";

// prettier-ignore
const NARROW = [
  337, 297, 336, 331, 363, 331, 331, 293, 331, 331, 344, 337, 337, 335, 229, 229, 338, 337, 170,
  335, 348, 232, 548, 435, 334, 338, 337, 341, 340, 282, 339, 350, 555, 367, 360, 233, 348, 337,
  342, 338, 342, 263, 338, 336, 174, 179, 355, 170, 505, 336, 337, 337, 338, 336, 345, 254, 339,
  355, 579, 358, 368, 231, 95, 133, 218, 177, 145, 191,
];

// prettier-ignore
const WIDE = [
  943, 911, 973, 977, 932, 960, 973, 879, 956, 975, 1179, 1084, 1075, 1070, 957, 875, 1120, 1107,
  493, 1065, 1000, 846, 1377, 1228, 1125, 1015, 1125, 1053, 1081, 1055, 1125, 1098, 1582, 1084,
  1123, 988, 1053, 1060, 978, 1068, 1055, 789, 1075, 1045, 453, 478, 980, 454, 1524, 1038, 1063,
  1060, 1061, 1032, 1036, 848, 1034, 983, 1423, 1021, 960, 917, 425, 258, 739, 346, 175, 466,
];

const UNKNOWN: [number, number] = [345, 1060];

/** Width of `text` in em at the given `font-stretch` percentage. */
export function textWidth(text: string, stretch: number): number {
  const t = (stretch - 50) / 100;
  let total = 0;
  // Accents do not change the width of a letter
  for (const character of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    const index = CHARACTERS.indexOf(character);
    const [narrow, wide] = index < 0 ? UNKNOWN : [NARROW[index], WIDE[index]];
    total += narrow + (wide - narrow) * t;
  }
  return total / 1000;
}
