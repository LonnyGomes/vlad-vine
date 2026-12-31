// Copy only catalog assets. The source directory also contains private cache
// data, evaluation folders and sometimes unprocessed photos.
import sharp from "sharp";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../images/", import.meta.url));
const target = fileURLToPath(
  new URL(
    "../../../apps/bulbutin-ng/public/assets/bulbutin-images/",
    import.meta.url,
  ),
);
const { images } = JSON.parse(
  await readFile(new URL("../images.json", import.meta.url), "utf8"),
);
await mkdir(target, { recursive: true });
async function prepare({ image, imageThumb }) {
  for (const file of [image, imageThumb]) {
    if (file !== basename(file) || file.startsWith(".")) {
      throw new Error("Invalid photo filename in catalog");
    }
    await copyFile(join(source, file), join(target, file));
  }

  // Keep the full composition and bake EXIF orientation into the pixels.
  for (const size of [1440, 2400]) {
    await sharp(join(source, image))
      .autoOrient()
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 83, effort: 3 })
      .toFile(join(target, `${size}-${image}.webp`));
  }
}

// Bound memory usage when processing high-resolution originals.
for (let i = 0; i < images.length; i += 3) {
  await Promise.all(images.slice(i, i + 3).map(prepare));
}
