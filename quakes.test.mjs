import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchQuakes, filterEvents, normalize, regions, summarize } from './quakes.js';

const generated = Date.now();
const feature = (id, lat, lon, daysAgo, mag, depth, place) => ({
  id,
  geometry: { type: 'Point', coordinates: [lon, lat, depth] },
  properties: { type: 'earthquake', mag, time: generated - daysAgo * 86_400_000, place },
});
const withType = (item, type) => ({ ...item, properties: { ...item.properties, type } });
const feed = {
  type: 'FeatureCollection',
  metadata: { generated },
  features: [
    feature('asia-1', 37, 127, 0.5, 4.2, 12, 'South Korea'),
    feature('eu-1', 48, 2, 3, 5.1, 25, 'France'),
    feature('old-1', 36, 140, 10, 6, 40, 'Japan'),
    feature('bad-1', 100, 1, 1, 4, 5, 'Invalid latitude'),
    withType(feature('explosion-1', 37, 127, 0, 4, 5, 'Explosion'), 'explosion'),
    { ...feature('line-1', 37, 127, 0, 4, 5, 'Line'), geometry: { type: 'LineString', coordinates: [127, 37, 5] } },
    feature('small-1', 37, 127, 0, 2.4, 5, 'Below threshold'),
    feature('asia-1', 37, 127, 0, 7, 5, 'Duplicate ID'),
    null,
  ],
};

test('normalize validates, maps fields, uses USGS event links, and sorts newest first', () => {
  const data = normalize(feed);
  assert.equal(data.generated, generated);
  assert.deepEqual(data.events.map(({ id }) => id), ['asia-1', 'eu-1', 'old-1']);
  assert.equal(new Set(data.events.map(({ id }) => id)).size, data.events.length);
  assert.equal(data.events[0].mag, 4.2);
  assert.equal(data.events[0].url, 'https://earthquake.usgs.gov/earthquakes/eventpage/asia-1');
  assert.deepEqual(Object.keys(data.events[0]), ['id', 'lat', 'lon', 'mag', 'depth', 'time', 'place', 'url']);
  assert.throws(() => normalize({ ...feed, features: [] }), /no valid earthquakes/);
  assert.throws(() => normalize({ ...feed, features: [null, withType(feature('boom', 0, 0, 0, 4, 1, 'Explosion'), 'explosion')] }), /no valid earthquakes/);
  assert.throws(() => normalize({}), TypeError);
});

test('filters by generated-relative day window, magnitude, region, and place query', () => {
  const data = normalize(feed);
  assert.deepEqual(filterEvents(data, { days: 1, minMag: 4, region: 'asia', query: 'korea' }).map(({ id }) => id), ['asia-1']);
  assert.deepEqual(filterEvents(data, { days: 7, region: 'europe' }).map(({ id }) => id), ['eu-1']);
  assert.equal(regions.asia, '아시아 경계 사각형 (위도 -10~80°, 경도 25~180°)');
  assert.throws(() => filterEvents(data, { days: 2 }), RangeError);
  assert.throws(() => filterEvents(data, { region: 'antarctica' }), RangeError);
  assert.throws(() => filterEvents(data, { region: 'toString' }), RangeError);
});

test('invalid feed times are rejected before replacing the view', () => {
  for (const value of [0, NaN, -1, Date.now() + 7 * 86400000, Infinity]) {
    assert.throws(() => normalize({ ...feed, metadata:{ generated:value } }), TypeError);
  }
});

test('reported depths above the reference level are valid, malformed coordinates are not', () => {
  const event = feature('high', 47, 16, 0.1, 3, -1.6, 'Mountain');
  const data = normalize({...feed, features:[{geometry:{coordinates:5}},event]});
  assert.equal(data.events.length,1);
  assert.equal(data.events[0].depth,-1.6);
});

test('summarize returns event records and nulls for an empty list', () => {
  const events = normalize(feed).events;
  const summary = summarize(events);
  assert.equal(summary.count, 3);
  assert.equal(summary.max.id, 'old-1');
  assert.equal(summary.deepest.id, 'old-1');
  assert.equal(summary.avgDepth, (12 + 25 + 40) / 3);
  assert.deepEqual(summarize([]), { count: 0, max: null, avgDepth: null, deepest: null });
});

test('fetchQuakes omits credentials and reports HTTP failures', async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  try {
    let request;
    globalThis.fetch = async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => feed };
    };
    assert.equal((await fetchQuakes(controller.signal)).events.length, 3);
    assert.equal(request.url, 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson');
    assert.equal(request.options.credentials, 'omit');
    assert.equal(request.options.signal, controller.signal);

    globalThis.fetch = async () => ({ ok: true, json: async () => ({ ...feed, features: [] }) });
    await assert.rejects(fetchQuakes(), /no valid earthquakes/);

    globalThis.fetch = async () => ({ ok: false, status: 503 });
    await assert.rejects(fetchQuakes(), /USGS feed request failed \(503\)/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
