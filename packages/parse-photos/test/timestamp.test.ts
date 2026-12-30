import assert from "node:assert/strict";
import test from "node:test";
import { captureTimestamp } from "../src/timestamp.js";

test("camera offsets take precedence over previous import times", () => {
  const previous = new Date("2025-12-19T20:08:04Z");
  const time = captureTimestamp("2025:12:19 15:08:04", "-04:00", previous);
  assert.equal(time.toISOString(), "2025-12-19T19:08:04.000Z");
});

test("positive offsets can cross midnight", () => {
  const time = captureTimestamp("2025:01:01 01:00:00", "+05:30");
  assert.equal(time.toISOString(), "2024-12-31T19:30:00.000Z");
});

test("photos without an offset keep their catalog timestamp", () => {
  const previous = new Date("2025-11-29T05:42:00Z");
  const time = captureTimestamp("2025:11:29 01:42:00", undefined, previous);
  assert.equal(time.getTime(), previous.getTime());
});

test("invalid times fail before they reach the catalog", () => {
  assert.throws(() => captureTimestamp("unknown", "-04:00"), /Invalid EXIF/);
});
