const eventUrl = (id) => `https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(id)}`;

export const regions = Object.freeze({
  all: '전 세계',
  asia: '아시아 경계 사각형 (위도 -10~80°, 경도 25~180°)',
  europe: '유럽 경계 사각형 (위도 34~72°, 경도 -25~60°)',
  africa: '아프리카 경계 사각형 (위도 -35~38°, 경도 -20~52°)',
  north: '북아메리카 경계 사각형 (위도 7~85°, 경도 -170~-50°)',
  south: '남아메리카 경계 사각형 (위도 -56~13°, 경도 -82~-34°)',
  oceania: '오세아니아 경계 사각형 (위도 -50~0°, 경도 110~180°)',
});

const bounds = {
  asia: [-10, 80, 25, 180],
  europe: [34, 72, -25, 60],
  africa: [-35, 38, -20, 52],
  north: [7, 85, -170, -50],
  south: [-56, 13, -82, -34],
  oceania: [-50, 0, 110, 180],
};

export function normalize(feed) {
  const generated = feed?.metadata?.generated;
  // A recent-events feed can't be dated far ahead of the device, even allowing for clock skew.
  if (feed?.type !== 'FeatureCollection' || !Number.isSafeInteger(generated)
    || generated <= 0 || generated > Date.now() + 86_400_000 || !Array.isArray(feed.features)) {
    throw new TypeError('Invalid USGS earthquake feed');
  }

  const seen = new Set();
  const events = feed.features.flatMap((feature) => {
    if (!feature || typeof feature !== 'object') return [];
    const { id, geometry, properties } = feature;
    if (!Array.isArray(geometry?.coordinates)) return [];
    const [lon, lat, depth] = geometry.coordinates;
    const { type, mag, time, place } = properties ?? {};
    if (typeof id !== 'string' || !id || ![lon, lat, depth, mag, time].every(Number.isFinite)
      || seen.has(id) || geometry?.type !== 'Point' || type !== 'earthquake' || mag < 2.5
      || lat < -90 || lat > 90 || lon < -180 || lon > 180 || time <= 0
      || time > generated || typeof place !== 'string') return [];
    seen.add(id);
    return [{ id, lat, lon, mag, depth, time, place, url: eventUrl(id) }];
  });

  if (!events.length) throw new TypeError('USGS feed contains no valid earthquakes');
  events.sort((a, b) => b.time - a.time);
  return { generated, events };
}

export async function fetchQuakes(signal) {
  const response = await fetch('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson', {
    method: 'GET',
    credentials: 'omit',
    headers: { Accept: 'application/geo+json' },
    signal,
  });
  if (!response.ok) throw new Error(`USGS feed request failed (${response.status})`);
  return normalize(await response.json());
}

export function filterEvents(data, { days = 30, minMag = -Infinity, region = 'all', query = '' } = {}) {
  if (!data || !Number.isFinite(data.generated) || !Array.isArray(data.events)) throw new TypeError('Invalid normalized earthquake data');
  if (![1, 7, 30].includes(days)) throw new RangeError('days must be 1, 7, or 30');
  if (!Number.isFinite(minMag) && minMag !== -Infinity) throw new TypeError('minMag must be a number');
  if (!Object.hasOwn(regions, region)) throw new RangeError(`Unknown region: ${region}`);
  const needle = String(query).trim().toLocaleLowerCase();
  const since = data.generated - days * 24 * 60 * 60 * 1000;
  const box = bounds[region];

  return data.events.filter((event) => event.time >= since && event.time <= data.generated && event.mag >= minMag
    && (!box || (event.lat >= box[0] && event.lat <= box[1] && event.lon >= box[2] && event.lon <= box[3]))
    && (!needle || event.place.toLocaleLowerCase().includes(needle)));
}

export function summarize(events) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  if (!events.length) return { count: 0, max: null, avgDepth: null, deepest: null };
  const max = events.reduce((best, event) => event.mag > best.mag ? event : best);
  const deepest = events.reduce((best, event) => event.depth > best.depth ? event : best);
  return { count: events.length, max, avgDepth: events.reduce((sum, event) => sum + event.depth, 0) / events.length, deepest };
}
