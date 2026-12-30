import "dotenv/config";
import { setTimeout as delay } from "node:timers/promises";
import emojiFlags from "emoji-flags";

export interface GeocodeResult {
  name: string;
  countryCode: string;
  countryName: string;
  adminName1: string;
  adminName2?: string;
  flag: string;
  distance: number;
}

interface AddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

interface GoogleResponse {
  status: string;
  results: { address_components: AddressComponent[] }[];
}

function unknownLocation(): GeocodeResult {
  return {
    name: "Unknown",
    countryCode: "XX",
    countryName: "Unknown",
    adminName1: "",
    flag: "🏳️",
    distance: 0,
  };
}

function selectLocation(results: GoogleResponse["results"]): GeocodeResult {
  if (!Array.isArray(results) || !results.length) {
    throw new Error("Malformed geocoding response: missing results");
  }

  // A Plus Code may come first. Prefer a town over a county, state or country.
  // Keep each candidate's address components together, especially at borders.
  let best: GeocodeResult | undefined;
  let bestRank = Infinity;
  for (const { address_components: components } of results) {
    if (!Array.isArray(components)) {
      throw new Error(
        "Malformed geocoding response: missing address components",
      );
    }
    const get = (type: string) =>
      components.find((c) => c.types.includes(type));
    const country = get("country");
    const countryCode = country?.short_name?.trim().toUpperCase();
    if (!country || !countryCode || !/^[A-Z]{2}$/.test(countryCode)) continue;

    const adminName1 = get("administrative_area_level_1")?.long_name ?? "";
    const adminName2 = get("administrative_area_level_2")?.long_name;
    const names = [
      get("locality")?.long_name ?? get("postal_town")?.long_name,
      get("sublocality")?.long_name ?? get("sublocality_level_1")?.long_name,
      get("premise")?.long_name,
      adminName2,
      adminName1,
      country.long_name,
    ];
    const rank = names.findIndex(Boolean);
    if (rank < 0 || rank >= bestRank) continue;

    const flag = emojiFlags.countryCode(countryCode);
    bestRank = rank;
    best = {
      name: names[rank]!,
      countryCode,
      countryName: flag?.name ?? country.long_name,
      adminName1,
      adminName2,
      flag: flag?.emoji ?? "🏳️",
      distance: 0,
    };
    if (rank === 0) break;
  }
  // Offshore coordinates can have a Plus Code but no country.
  if (
    !best &&
    !results.some((r) =>
      r.address_components.some((c) => c.types.includes("plus_code")),
    )
  ) {
    throw new Error("Geocoding response has no usable country");
  }
  return best ?? unknownLocation();
}

export async function initGeocoder(): Promise<void> {
  if (!process.env.GOOGLE_MAPS_API_KEY?.trim()) {
    throw new Error("GOOGLE_MAPS_API_KEY is required for new location lookups");
  }
}

export async function geocode(
  longitude: number,
  latitude: number,
): Promise<GeocodeResult> {
  if (
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180 ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90
  ) {
    throw new Error("Invalid GPS coordinates");
  }
  await initGeocoder();
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("latlng", `${latitude},${longitude}`);
  url.searchParams.set("key", process.env.GOOGLE_MAPS_API_KEY!.trim());

  // Never include the request URL, coordinates or provider error text in logs.
  let reason = "network error";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await delay(250 * 2 ** (attempt - 1));
    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    } catch {
      reason = "network error or timeout";
      continue;
    }
    if (!response.ok) {
      reason = `HTTP ${response.status}`;
      await response.body?.cancel();
      if (response.status === 429 || response.status >= 500) continue;
      throw new Error(`Geocoding failed: ${reason}`);
    }

    let data: GoogleResponse;
    try {
      data = (await response.json()) as GoogleResponse;
    } catch {
      reason = "unreadable response";
      continue;
    }
    if (data.status === "ZERO_RESULTS") return unknownLocation();
    if (data.status === "OK") return selectLocation(data.results);
    if (data.status === "OVER_QUERY_LIMIT" || data.status === "UNKNOWN_ERROR") {
      reason = data.status;
      continue;
    }
    const status = [
      "REQUEST_DENIED",
      "INVALID_REQUEST",
      "OVER_DAILY_LIMIT",
    ].includes(data.status)
      ? data.status
      : "unexpected response";
    throw new Error(`Geocoding failed: ${status}`);
  }
  throw new Error(`Geocoding failed after 3 attempts: ${reason}`);
}

export function cachedGeocoder(locations = new Map<string, GeocodeResult>()) {
  return async (longitude: number, latitude: number) => {
    const key = `${longitude},${latitude}`;
    const cached = locations.get(key);
    if (cached) return cached;
    const result = await geocode(longitude, latitude);
    locations.set(key, result);
    return result;
  };
}

export async function geocodeBatch(
  coordinates: Array<{ longitude: number; latitude: number }>,
): Promise<GeocodeResult[]> {
  const lookup = cachedGeocoder();
  const results: GeocodeResult[] = [];
  for (const { longitude, latitude } of coordinates) {
    results.push(await lookup(longitude, latitude));
  }
  return results;
}
