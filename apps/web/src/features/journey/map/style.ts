import type { StyleSpecification } from 'maplibre-gl';

export const COLORS = {
  water: '#EEE4CF',
  land: '#E0D0B4',
  coast: '#65584A',
  graticule: '#AA9A82',
  route: '#762930',
  routeMuted: '#591C24',
};

function graticule(step = 15): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (let lng = -180; lng <= 180; lng += step) {
    const coords: [number, number][] = [];
    for (let lat = -80; lat <= 80; lat += 5) coords.push([lng, lat]);
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  for (let lat = -75; lat <= 75; lat += step) {
    const coords: [number, number][] = [];
    for (let lng = -180; lng <= 180; lng += 5) coords.push([lng, lat]);
    features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } });
  }
  return { type: 'FeatureCollection', features };
}

export const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Custom atlas style: self-hosted Natural Earth geometry, no remote tiles, glyphs or sprites. */
export function atlasStyle(origin: string): StyleSpecification {
  return {
    version: 8,
    sources: {
      land: { type: 'geojson', data: `${origin}/maps/land.geojson` },
      lakes: { type: 'geojson', data: `${origin}/maps/lakes.geojson` },
      graticule: { type: 'geojson', data: graticule() },
      routes: { type: 'geojson', data: EMPTY },
      active: { type: 'geojson', data: EMPTY },
      places: { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 28, clusterMaxZoom: 5, clusterProperties: { selected: ['max', ['get', 'selected']] } },
    },
    layers: [
      { id: 'water', type: 'background', paint: { 'background-color': COLORS.water } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': COLORS.land } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': COLORS.water } },
      // Land and water differ by only 1.2:1, so the coastline carries the boundary (muted: ≥4.5:1 on both).
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': COLORS.coast, 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.4, 5, 0.9] } },
      { id: 'lake-shore', type: 'line', source: 'lakes', paint: { 'line-color': COLORS.coast, 'line-width': 0.4 } },
      { id: 'graticule', type: 'line', source: 'graticule', paint: { 'line-color': COLORS.graticule, 'line-width': 0.5, 'line-opacity': 0.45 } },
      {
        id: 'routes-documented',
        type: 'line',
        source: 'routes',
        filter: ['==', ['get', 'geometryClass'], 'documented-path'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': COLORS.routeMuted, 'line-width': 1.6, 'line-opacity': 0.6 },
      },
      {
        id: 'routes-uncertain',
        type: 'line',
        source: 'routes',
        filter: ['!=', ['get', 'geometryClass'], 'documented-path'],
        layout: { 'line-join': 'round' },
        paint: { 'line-color': COLORS.routeMuted, 'line-width': 1.4, 'line-opacity': 0.5, 'line-dasharray': [2, 2] },
      },
      {
        id: 'active-documented',
        type: 'line',
        source: 'active',
        filter: ['==', ['get', 'geometryClass'], 'documented-path'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': COLORS.route, 'line-width': 3.2 },
      },
      {
        id: 'active-uncertain',
        type: 'line',
        source: 'active',
        filter: ['!=', ['get', 'geometryClass'], 'documented-path'],
        layout: { 'line-join': 'round' },
        paint: { 'line-color': COLORS.route, 'line-width': 3, 'line-dasharray': [1.6, 1.4] },
      },
      // Invisible layer so clustered features are queryable; markers themselves are accessible DOM buttons.
      { id: 'places-hit', type: 'circle', source: 'places', paint: { 'circle-radius': 1, 'circle-opacity': 0 } },
    ],
  };
}

/** Coordinates up to a fraction of the line's length (bounded slicing; never a one-point line). */
export function sliceLine(coords: [number, number][], progress: number): [number, number][] {
  if (progress >= 1) return coords;
  if (progress <= 0 || coords.length < 2) return [];
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const d = Math.hypot(coords[i]![0] - coords[i - 1]![0], coords[i]![1] - coords[i - 1]![1]);
    seg.push(d);
    total += d;
  }
  const target = total * progress;
  const out: [number, number][] = [coords[0]!];
  let acc = 0;
  for (let i = 1; i < coords.length; i++) {
    const d = seg[i - 1]!;
    if (acc + d >= target) {
      const t = d === 0 ? 0 : (target - acc) / d;
      const a = coords[i - 1]!;
      const b = coords[i]!;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      break;
    }
    out.push(coords[i]!);
    acc += d;
  }
  return out.length >= 2 ? out : [];
}
