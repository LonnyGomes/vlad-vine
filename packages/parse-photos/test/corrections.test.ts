import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import exifr from "exifr";
import { loadImageData } from "../src/data.js";
import { photoCorrection } from "../src/photo-corrections.js";
import { processImages } from "../src/utils.js";

test("a new file with the same name never inherits a correction", () => {
  assert.equal(photoCorrection("1644.jpg", "different-content"), undefined);
});

test("reviewed dates and pins survive cold and cached imports", async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "photo-corrections-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const request = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected request");
  });
  const files = [
    "1644.jpg",
    "1688.jpg",
    "4B3D1447-AFE7-4E8D-95BB-D95223BF9506.jpg",
    "DF1A3E46-4BB5-4900-A268-CDAEEE931E28.jpg",
    "IMG_1476.jpeg",
  ];
  for (const file of files) {
    await fs.copyFile(
      new URL("../images/" + file, import.meta.url),
      path.join(dir, file),
    );
  }
  const { images } = await loadImageData();
  const lombok = images.find((row) => row.image === "IMG_1476.jpeg")!;
  const home = [-77, 39] as const;
  const cold = await processImages(dir, home, {
    previous: [
      {
        ...lombok,
        id: 0,
        timestamp: new Date("2026-01-10T21:39:07Z"),
        dateEstimated: undefined,
        tripStart: undefined,
      },
    ],
  });
  const warm = await processImages(dir, home, { previous: cold.images });
  assert.equal(request.mock.callCount(), 0);
  assert.equal(JSON.stringify(warm), JSON.stringify(cold));
  assert.equal(cold.images.length, 5);
  for (const row of cold.images) {
    assert.equal(row.dateEstimated, true);
    const day = row.timestamp.toISOString().slice(0, 10);
    if (row.image === "IMG_1476.jpeg") {
      assert.equal(day, "2025-09-09");
      assert.equal(row.tripStart, "2025-08-16");
      assert.equal(row.latitude, lombok.latitude);
      continue;
    }
    assert.equal(row.countryCode, "BQ");
    assert.equal(day, "2026-01-26");
    const original = await exifr.parse(path.join(dir, row.image));
    if (row.image.startsWith("4B3D")) {
      assert.equal(row.locationSource, "estimated");
      assert.ok(
        Math.abs(row.latitude - 12.13) < 0.01 &&
          Math.abs(row.longitude + 68.285) < 0.01,
      );
    } else {
      assert.equal(row.locationSource, "approximate");
      assert.equal(row.latitude, original.latitude);
      assert.equal(row.longitude, original.longitude);
    }
  }
});
