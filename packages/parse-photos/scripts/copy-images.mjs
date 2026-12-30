// Copy only catalog assets. The source directory also contains private cache
// data, evaluation folders and sometimes unprocessed photos.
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
for (const { image, imageThumb } of images) {
  for (const file of [image, imageThumb]) {
    if (file !== basename(file) || file.startsWith(".")) {
      throw new Error("Invalid photo filename in catalog");
    }
    await copyFile(join(source, file), join(target, file));
  }
}
