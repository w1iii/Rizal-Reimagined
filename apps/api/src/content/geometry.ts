type LngLat = [number, number];

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Great-circle interpolation between two points (fraction f in [0,1]). */
function interpolate(a: LngLat, b: LngLat, f: number): LngLat {
  const [l1, p1] = [toRad(a[0]), toRad(a[1])];
  const [l2, p2] = [toRad(b[0]), toRad(b[1])];
  const d =
    2 *
    Math.asin(
      Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2),
    );
  if (d === 0) return a;
  const A = Math.sin((1 - f) * d) / Math.sin(d);
  const B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
  const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
  const z = A * Math.sin(p1) + B * Math.sin(p2);
  return [toDeg(Math.atan2(y, x)), toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)))];
}

function arcDegrees(a: LngLat, b: LngLat): number {
  const [l1, p1] = [toRad(a[0]), toRad(a[1])];
  const [l2, p2] = [toRad(b[0]), toRad(b[1])];
  return toDeg(
    2 * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2)),
  );
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Densifies a polyline along great circles and unwraps longitudes so consecutive points never
 * jump more than 180°. Routes crossing the antimeridian therefore continue past ±180 instead of
 * sweeping across the whole map; MapLibre renders unwrapped coordinates on the adjacent world copy.
 */
export function buildRouteGeometry(points: LngLat[], stepDegrees = 2): LngLat[] {
  const out: LngLat[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const n = Math.max(1, Math.ceil(arcDegrees(a, b) / stepDegrees));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) out.push(interpolate(a, b, k / n));
  }
  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1]!;
    let lng = out[i]![0];
    while (lng - prev[0] > 180) lng -= 360;
    while (lng - prev[0] < -180) lng += 360;
    out[i] = [lng, out[i]![1]];
  }
  return out.map(([x, y]) => [round(x), round(y)]);
}
