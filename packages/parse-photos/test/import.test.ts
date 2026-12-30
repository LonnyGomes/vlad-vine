import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { processImages } from "../src/utils.js";

const home = [-77, 39] as const;
const first = new URL("../images/IMG_1476.jpeg", import.meta.url);
const second = new URL("../images/IMG_1975.jpeg", import.meta.url);

async function setup(t: TestContext) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "parse-photos-"));
  const original = process.env.GOOGLE_MAPS_API_KEY;
  process.env.GOOGLE_MAPS_API_KEY = "test-only";
  t.after(async () => {
    if (original === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
    else process.env.GOOGLE_MAPS_API_KEY = original;
    await fs.rm(dir, { recursive: true, force: true });
  });
  const file = (name: string) => path.join(dir, name);
  await fs.copyFile(first, file("b.jpeg"));
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      status: "OK",
      results: [
        {
          address_components: [
            { types: ["country"], long_name: "Indonesia", short_name: "ID" },
          ],
        },
      ],
    }),
  );
  return { dir, file, request };
}

test("reuses exact coordinates, keeps IDs stable, and repairs thumbnails offline", async (t) => {
  const { dir, file, request } = await setup(t);
  const original = await processImages(dir, home);
  const thumb = file("thumb-b.webp");
  const bytes = await fs.readFile(thumb);
  const mtime = (await fs.stat(thumb)).mtimeMs;
  delete process.env.GOOGLE_MAPS_API_KEY;
  await fs.copyFile(first, file("a.jpeg"));
  const appended = await processImages(dir, home);
  assert.equal(appended.images.length, 2);
  assert.equal(
    appended.images.find((i) => i.image === "b.jpeg")?.id,
    original.images[0].id,
  );
  assert.equal((await fs.stat(thumb)).mtimeMs, mtime);
  await fs.unlink(thumb);
  await fs.writeFile(file("thumb-a.webp"), "damaged");
  const repaired = await processImages(dir, home);
  assert.deepEqual(await fs.readFile(thumb), bytes);
  assert.deepEqual(await fs.readFile(file("thumb-a.webp")), bytes);
  assert.equal(repaired.imagesPoints.features.length, 2);
  assert.equal(request.mock.callCount(), 1);
  await fs.unlink(file("b.jpeg"));
  const remaining = await processImages(dir, home);
  assert.deepEqual(
    remaining.images.map((i) => i.id),
    [0],
  );
});

test("a cold checkout uses the saved catalog, then detects a replacement under the same name", async (t) => {
  const { dir, file, request } = await setup(t);
  const before = await processImages(dir, home);
  await fs.unlink(file(".import-cache.json"));
  const cold = await processImages(dir, home, { previous: before.images });
  assert.equal(request.mock.callCount(), 1);
  assert.deepEqual(cold, before);
  const thumb = file("thumb-b.webp");
  const bytes = await fs.readFile(thumb);
  await fs.copyFile(second, file("b.jpeg"));
  const after = await processImages(dir, home);
  assert.equal(request.mock.callCount(), 2);
  assert.notEqual(after.images[0].latitude, before.images[0].latitude);
  assert.notDeepEqual(await fs.readFile(thumb), bytes);
});

test("retryUnknown refreshes only unknown coordinates and never caches a provider failure", async (t) => {
  const { dir, file, request } = await setup(t);
  request.mock.mockImplementationOnce(async () =>
    Response.json({ status: "ZERO_RESULTS" }),
  );
  const initial = await processImages(dir, home);
  assert.equal(initial.images[0].countryCode, "XX");
  await fs.copyFile(second, file("c.jpeg"));
  await processImages(dir, home);
  assert.equal(request.mock.callCount(), 2);
  const cache = file(".import-cache.json");
  const previous = await fs.readFile(cache);
  request.mock.mockImplementationOnce(async () =>
    Response.json({ status: "REQUEST_DENIED" }),
  );
  await assert.rejects(
    processImages(dir, home, { retryUnknown: true }),
    /REQUEST_DENIED/,
  );
  assert.deepEqual(await fs.readFile(cache), previous);
  const retried = await processImages(dir, home, { retryUnknown: true });
  assert.equal(request.mock.callCount(), 4);
  assert.ok(retried.images.every((i) => i.countryCode === "ID"));
});

test("a failed batch leaves existing thumbnails in place", async (t) => {
  const { dir, file, request } = await setup(t);
  await fs.copyFile(second, file("c.jpeg"));
  await fs.writeFile(file("thumb-b.webp"), "keep");
  request.mock.mockImplementationOnce(
    async () => Response.json({ status: "REQUEST_DENIED" }),
    1,
  );
  await assert.rejects(processImages(dir, home), /REQUEST_DENIED/);
  assert.equal(await fs.readFile(file("thumb-b.webp"), "utf8"), "keep");
  await assert.rejects(fs.stat(file(".import-cache.json")), { code: "ENOENT" });
});
