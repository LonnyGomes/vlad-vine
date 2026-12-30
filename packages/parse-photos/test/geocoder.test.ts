import assert from "node:assert/strict";
import test, { afterEach, beforeEach } from "node:test";
import { geocode, geocodeBatch } from "../src/geocoder-online.js";

const component = (
  type: string,
  long_name: string,
  short_name = long_name,
) => ({ types: [type], long_name, short_name });
const plus = { address_components: [component("plus_code", "Example")] };
const county = {
  address_components: [
    component("administrative_area_level_2", "Hoonah-Angoon Census Area"),
    component("administrative_area_level_1", "Alaska", "AK"),
    component("country", "United States", "US"),
  ],
};
const ok = (...results: unknown[]) => Response.json({ status: "OK", results });

const original = process.env.GOOGLE_MAPS_API_KEY;
beforeEach(() => {
  process.env.GOOGLE_MAPS_API_KEY = "test-only";
});
afterEach(() => {
  if (original === undefined) delete process.env.GOOGLE_MAPS_API_KEY;
  else process.env.GOOGLE_MAPS_API_KEY = original;
});

test("skips a Plus Code when a later result identifies the Alaska county", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    ok(plus, county),
  );
  const location = await geocode(-134, 58);
  assert.equal(
    new URL(String(request.mock.calls[0].arguments[0])).searchParams.get(
      "latlng",
    ),
    "58,-134",
  );
  assert.equal(location.name, "Hoonah-Angoon Census Area");
  assert.equal(location.adminName1, "Alaska");
  assert.equal(location.countryCode, "US");
  assert.equal(location.flag, "🇺🇸");
});

test("uses the most specific result without mixing address components", async (t) => {
  const city = {
    address_components: [
      component("locality", "Vancouver"),
      component("country", "Canada", "CA"),
    ],
  };
  t.mock.method(globalThis, "fetch", async () => ok(county, city));
  const location = await geocode(-123, 49);
  assert.equal(location.name, "Vancouver");
  assert.equal(location.countryCode, "CA");
  assert.equal(location.adminName2, undefined);
});

test("no matches and offshore Plus Codes are valid unknown locations", async (t) => {
  const responses = [Response.json({ status: "ZERO_RESULTS" }), ok(plus)];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  for (let i = 0; i < 2; i++)
    assert.equal((await geocode(0, 0)).countryCode, "XX");
});

test("malformed results and denied requests fail without disclosing provider details", async (t) => {
  const responses = [
    ok(),
    ok({ address_components: [] }),
    Response.json({
      status: "REQUEST_DENIED",
      error_message: "test-only",
    }),
    new Response(null, { status: 403 }),
  ];
  const request = t.mock.method(globalThis, "fetch", async () =>
    responses.shift(),
  );
  await assert.rejects(geocode(0, 0), /missing results/);
  await assert.rejects(geocode(0, 0), /no usable country/);
  await assert.rejects(geocode(0, 0), {
    message: "Geocoding failed: REQUEST_DENIED",
  });
  await assert.rejects(geocode(0, 0), /HTTP 403/);
  assert.equal(request.mock.callCount(), 4);
});

test("retries network and server errors before accepting a response", async (t) => {
  let attempts = 0;
  t.mock.method(globalThis, "fetch", async () => {
    if (++attempts === 1) throw new Error("offline");
    if (attempts === 2) return new Response(null, { status: 503 });
    return ok(county);
  });
  assert.equal((await geocode(0, 0)).adminName1, "Alaska");
  assert.equal(attempts, 3);
});

test("stops after three quota failures instead of saving Unknown", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ status: "OVER_QUERY_LIMIT" }),
  );
  await assert.rejects(geocode(0, 0), /3 attempts: OVER_QUERY_LIMIT/);
  assert.equal(request.mock.callCount(), 3);
});

test("missing credentials and invalid coordinates fail before fetch", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => ok(county));
  await assert.rejects(geocode(181, 0), /Invalid GPS/);
  await assert.rejects(geocode(0, NaN), /Invalid GPS/);
  delete process.env.GOOGLE_MAPS_API_KEY;
  await assert.rejects(geocode(0, 0), /GOOGLE_MAPS_API_KEY/);
  assert.equal(request.mock.callCount(), 0);
});

test("batch requests reuse repeated coordinates without merging nearby points", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () => ok(county));
  const point = { longitude: -134, latitude: 58 };
  const results = await geocodeBatch([
    point,
    { ...point, latitude: 58.00001 },
    point,
  ]);
  assert.equal(results.length, 3);
  assert.equal(request.mock.callCount(), 2);
});
