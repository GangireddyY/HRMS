import { COUNTRY_OPTIONS } from '@/shared/utils/options';

export type PlaceFromCoords = {
  city: string;
  state: string;
  country: string | null;
  timezone: string | null;
  addressLine1: string;
};

/** Default IANA zone when we only know the country (our country list). */
const COUNTRY_TIMEZONE: Record<string, string> = {
  IN: 'Asia/Kolkata',
  US: 'America/New_York',
  GB: 'Europe/London',
  AE: 'Asia/Dubai',
  SG: 'Asia/Singapore',
  AU: 'Australia/Sydney',
  CA: 'America/Toronto',
  DE: 'Europe/Berlin',
};

type NominatimAddress = {
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country_code?: string;
  postcode?: string;
};

/**
 * Resolve lat/long to city, state, country and timezone (Nominatim + Open-Meteo).
 * Returns null when the lookup fails.
 */
export async function placeFromCoords(latitude: number, longitude: number): Promise<PlaceFromCoords | null> {
  try {
    const [place, timezone] = await Promise.all([lookupPlace(latitude, longitude), lookupTimezone(latitude, longitude)]);
    if (!place) return null;
    return { ...place, timezone: timezone ?? (place.country ? COUNTRY_TIMEZONE[place.country] ?? null : null) };
  } catch {
    return null;
  }
}

async function lookupPlace(latitude: number, longitude: number): Promise<Omit<PlaceFromCoords, 'timezone'> | null> {
  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('lat', String(latitude));
  url.searchParams.set('lon', String(longitude));
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('zoom', '14');
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { address?: NominatimAddress; display_name?: string };
  const a = data.address;
  if (!a) return null;

  const code = (a.country_code ?? '').toUpperCase();
  const country = COUNTRY_OPTIONS.some((c) => c.value === code) ? code : null;
  const city = a.city || a.town || a.village || a.municipality || a.county || '';
  const state = a.state || a.state_district || '';
  const street = [a.road, a.neighbourhood || a.suburb].filter(Boolean).join(', ');

  return {
    city,
    state,
    country,
    addressLine1: street || '',
  };
}

async function lookupTimezone(latitude: number, longitude: number): Promise<string | null> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('current', 'temperature_2m');
  url.searchParams.set('timezone', 'auto');
  const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!res.ok) return null;
  const data = (await res.json()) as { timezone?: string };
  return data.timezone || null;
}
