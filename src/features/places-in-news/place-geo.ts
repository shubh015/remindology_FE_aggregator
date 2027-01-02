import type { PlaceInNews } from '@/types/features';

export interface PlaceGeo {
  lat: number;
  lng: number;
  /** Half-width of the close-up view, in degrees of longitude. */
  span?: number;
}

// Hand-checked positions for places the geocoder misses or puts in the wrong spot.
// They win over the API's own lat/lng. Keys are lower-case place names.
const PLACE_GEO: Record<string, PlaceGeo> = {
  'niño 3.4 region': { lat: 0, lng: -145, span: 32 },
  'tahiti and darwin': { lat: -17.67, lng: -149.45, span: 20 },
  'mumbai-ahmedabad high speed rail (mahsr) corridor': { lat: 21.19, lng: 72.9 },
  'thane creek flamingo wildlife sanctuary': { lat: 19.13, lng: 72.98 },
  'chorao island wildlife sanctuary': { lat: 15.52, lng: 73.87 },
  'bhitarkanika wildlife sanctuary': { lat: 20.72, lng: 86.9 },
  'apsarakonda-mugali marine wildlife sanctuary': { lat: 14.22, lng: 74.45 },
  'sharavathi river': { lat: 14.02, lng: 74.95 },
  'cauvery wildlife sanctuary': { lat: 12.05, lng: 77.3 },
  'nauradehi wildlife sanctuary': { lat: 23.35, lng: 79.2 },
  'national chambal sanctuary': { lat: 26.66, lng: 77.93 },
  'katarniaghat wildlife sanctuary': { lat: 28.33, lng: 81.13 },
  'satkosia gorge sanctuary': { lat: 20.58, lng: 84.83 },
  'six degree channel': { lat: 6.2, lng: 94.45, span: 1.6 },
  'great nicobar island': { lat: 7.05, lng: 93.8, span: 1.2 },
  'galathea bay': { lat: 6.81, lng: 93.87, span: 0.8 },
  'campbell bay': { lat: 7.01, lng: 93.93, span: 0.8 },
};

export function geoFor(place: PlaceInNews): PlaceGeo | null {
  const known = PLACE_GEO[place.name.trim().toLowerCase()];
  if (known) return known;
  if (place.lat == null || place.lng == null) return null;
  return { lat: place.lat, lng: place.lng };
}

// "Reasi" and "Reasi District" on the same day are one pin. The entry that links to
// an article is the one worth keeping.
export function dedupePlaces(places: PlaceInNews[]): PlaceInNews[] {
  const kept = new Map<string, PlaceInNews>();
  for (const p of places) {
    const base = p.name.trim().toLowerCase().replace(/\s+(district|province|city)$/, '');
    const key = `${p.newsDate}|${base}`;
    const prev = kept.get(key);
    if (!prev || (!prev.currentAffairId && p.currentAffairId)) kept.set(key, p);
  }
  return [...kept.values()];
}
