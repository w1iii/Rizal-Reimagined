import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { GeoJSONSource, LngLatBoundsLike, Map as MLMap, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { LocateFixed, Maximize, Minimize, Minus, Plus, Route as RouteIcon } from 'lucide-react';
import type { Segment } from '@rizal/contracts';
import type { Place } from '../state/journey';
import { EMPTY, atlasStyle, sliceLine } from './style';

export type MapFailure = 'webgl' | 'data' | 'context-lost';

export interface AtlasHandle {
  /** Camera to a place; resolves when the move ends, or immediately if stopped/reduced. */
  focusPlace(locationId: string, animate: boolean, durationMs?: number): Promise<void>;
  /** Frame a route (antimeridian-safe: coordinates are already unwrapped). */
  frameSegment(segment: Segment, animate: boolean, durationMs?: number): Promise<void>;
  setActiveRoute(segment: Segment | null, progress: number): void;
  stop(): void;
}

interface Props {
  places: Place[];
  segments: Segment[];
  selectedLocationId: string | null;
  /** Route shown for the current selection when not drawing during playback. */
  activeSegment: Segment | null;
  onSelectPlace: (place: Place) => void;
  /** A real user gesture moved the map (used to interrupt playback). */
  onUserGesture: () => void;
  onFailure: (f: MapFailure) => void;
  onReady: () => void;
  eventCounts: Map<string, number>;
}

const PADDING = { top: 56, bottom: 56, left: 56, right: 72 };

function boundsOf(coords: [number, number][]): LngLatBoundsLike {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of coords) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return [
    [minX, minY],
    [maxX, maxY],
  ];
}

export const AtlasMap = forwardRef<AtlasHandle, Props>(function AtlasMap(
  {
    places,
    segments,
    selectedLocationId,
    activeSegment,
    onSelectPlace,
    onUserGesture,
    onFailure,
    onReady,
    eventCounts,
  },
  ref,
) {
  const frameRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const libRef = useRef<typeof import('maplibre-gl') | null>(null);
  const markersRef = useRef(new Map<string, Marker>());
  const placesRef = useRef(places);
  const selectedRef = useRef(selectedLocationId);
  const countsRef = useRef(eventCounts);
  const callbacks = useRef({ onSelectPlace, onUserGesture, onFailure, onReady });
  const [loaded, setLoaded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const fullscreenSupported = typeof document !== 'undefined' && !!document.fullscreenEnabled;

  callbacks.current = { onSelectPlace, onUserGesture, onFailure, onReady };
  placesRef.current = places;
  selectedRef.current = selectedLocationId;
  countsRef.current = eventCounts;

  const fitAll = useCallback((animate: boolean) => {
    const map = mapRef.current;
    const pts = placesRef.current.map(
      (p) => [p.location.lng!, p.location.lat!] as [number, number],
    );
    if (!map || !pts.length) return;
    map.fitBounds(boundsOf(pts), {
      padding: PADDING,
      maxZoom: 4,
      animate,
      duration: animate ? 900 : 0,
    });
  }, []);

  /** Rebuild DOM markers for clusters and single places currently in view. */
  const syncMarkers = useCallback(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib || !map.getSource('places')) return;
    const seen = new Set<string>();
    const feats = map.querySourceFeatures('places');
    for (const f of feats) {
      const props = f.properties as Record<string, unknown>;
      const coords = (f.geometry as GeoJSON.Point).coordinates as [number, number];
      const isCluster = !!props.cluster;
      const key = isCluster ? `c${String(props.cluster_id)}` : `p${String(props.locationId)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let marker = markersRef.current.get(key);
      if (!marker) {
        const el = document.createElement('button');
        el.type = 'button';
        if (isCluster) {
          const count = Number(props.point_count);
          el.className = 'atlas-cluster';
          el.innerHTML = `<span aria-hidden="true">${count}</span><span class="label" aria-hidden="true"></span>`;
          const clusterId = Number(props.cluster_id);
          el.addEventListener('click', async () => {
            const src = map.getSource('places') as GeoJSONSource;
            const zoom = await src.getClusterExpansionZoom(clusterId);
            map.easeTo({ center: coords, zoom: Math.min(zoom + 0.2, 7) });
          });
        } else {
          const id = String(props.locationId);
          el.className = 'atlas-marker';
          el.innerHTML =
            '<span class="pin" aria-hidden="true"></span><span class="label" aria-hidden="true"></span>';
          el.addEventListener('click', () => {
            const place = placesRef.current.find((p) => p.location.id === id);
            if (place) callbacks.current.onSelectPlace(place);
          });
        }
        marker = new lib.Marker({ element: el, anchor: 'center' }).setLngLat(coords).addTo(map);
        markersRef.current.set(key, marker);
      } else {
        marker.setLngLat(coords);
      }
      if (isCluster) {
        // Clusters aggregate a `selected` flag so a selected place inside a cluster stays visible.
        const el = marker.getElement();
        const count = Number(props.point_count);
        const hasSelected = Number(props.selected) > 0;
        const name = hasSelected
          ? (placesRef.current.find((p) => p.location.id === selectedRef.current)?.location.name ??
            '')
          : '';
        el.dataset.selected = String(hasSelected);
        el.setAttribute(
          'aria-label',
          `${count} places close together${hasSelected ? `, including the selected place ${name}` : ''}. Zoom in to separate them.`,
        );
        const label = el.querySelector('.label');
        if (label) label.textContent = name;
        el.style.zIndex = hasSelected ? '2' : '1';
      }
      if (!isCluster) {
        const id = String(props.locationId);
        const el = marker.getElement();
        const place = placesRef.current.find((p) => p.location.id === id);
        const selected = selectedRef.current === id;
        const n = countsRef.current.get(id) ?? place?.eventIds.length ?? 0;
        el.setAttribute('aria-pressed', String(selected));
        el.setAttribute(
          'aria-label',
          `${place?.location.name ?? id}: ${n} ${n === 1 ? 'event' : 'events'}${selected ? ', selected' : ''}`,
        );
        el.title = place?.location.name ?? id;
        const label = el.querySelector('.label');
        if (label) label.textContent = selected ? (place?.location.name ?? '') : '';
        el.style.zIndex = selected ? '2' : '1';
      }
    }
    for (const [key, marker] of markersRef.current) {
      if (!seen.has(key)) {
        marker.remove();
        markersRef.current.delete(key);
      }
    }
  }, []);

  // Create the map once per mounted journey route.
  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    (async () => {
      let lib: typeof import('maplibre-gl');
      try {
        lib = await import('maplibre-gl');
      } catch {
        callbacks.current.onFailure('data');
        return;
      }
      if (cancelled || !containerRef.current) return;
      libRef.current = lib;
      lib.setWorkerUrl(new URL(workerUrl, window.location.href).href);
      let map: MLMap;
      try {
        map = new lib.Map({
          container: containerRef.current,
          style: atlasStyle(window.location.origin),
          bounds: [
            [-125, -5],
            [145, 58],
          ],
          fitBoundsOptions: { padding: 24 },
          minZoom: 0.5,
          maxZoom: 7, // matches coastline generalization; no false street-level detail
          renderWorldCopies: true,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          cooperativeGestures: true,
          attributionControl: false,
          maxPitch: 0,
        });
      } catch {
        callbacks.current.onFailure('webgl');
        return;
      }
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      mapRef.current = map;
      map
        .getCanvas()
        .setAttribute(
          'aria-label',
          'Interactive atlas of Rizal’s journeys. Use the place buttons or the chronological list.',
        );

      map.on('error', (e) => {
        const src = (e as { sourceId?: string }).sourceId;
        if (src === 'land' || src === 'lakes') callbacks.current.onFailure('data');
      });
      map.on('webglcontextlost', () => callbacks.current.onFailure('context-lost'));
      map.on('movestart', (e) => {
        if ((e as { originalEvent?: Event }).originalEvent) callbacks.current.onUserGesture();
      });
      map.on('render', () => {
        if (map.isSourceLoaded('places')) syncMarkers();
      });
      map.on('load', () => {
        if (cancelled) return;
        setLoaded(true);
        callbacks.current.onReady();
      });
      observer = new ResizeObserver(() => map.resize());
      observer.observe(containerRef.current!);
    })();
    const markers = markersRef.current;
    return () => {
      cancelled = true;
      observer?.disconnect();
      for (const mk of markers.values()) mk.remove();
      markers.clear();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [syncMarkers]);

  // Places → clustered source.
  useEffect(() => {
    const map = mapRef.current;
    if (!loaded || !map) return;
    (map.getSource('places') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: places.map((p) => ({
        type: 'Feature',
        properties: {
          locationId: p.location.id,
          selected: p.location.id === selectedLocationId ? 1 : 0,
        },
        geometry: { type: 'Point', coordinates: [p.location.lng!, p.location.lat!] },
      })),
    });
  }, [loaded, places, selectedLocationId]);

  // Visible journey connections.
  useEffect(() => {
    const map = mapRef.current;
    if (!loaded || !map) return;
    (map.getSource('routes') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: segments.map((s) => ({
        type: 'Feature',
        properties: { id: s.id, geometryClass: s.geometryClass },
        geometry: { type: 'LineString', coordinates: s.coordinates },
      })),
    });
  }, [loaded, segments]);

  // Selection highlight without recreating the map.
  useEffect(() => {
    if (loaded) syncMarkers();
  }, [loaded, selectedLocationId, eventCounts, syncMarkers]);

  const setActiveRoute = useCallback((segment: Segment | null, progress: number) => {
    const map = mapRef.current;
    const src = map?.getSource('active') as GeoJSONSource | undefined;
    if (!src) return;
    const coords = segment ? sliceLine(segment.coordinates as [number, number][], progress) : [];
    src.setData(
      coords.length >= 2
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: { geometryClass: segment!.geometryClass },
                geometry: { type: 'LineString', coordinates: coords },
              },
            ],
          }
        : EMPTY,
    );
  }, []);

  useEffect(() => {
    if (loaded) setActiveRoute(activeSegment, 1);
  }, [loaded, activeSegment, setActiveRoute]);

  const waitForMove = (map: MLMap) =>
    new Promise<void>((resolve) => {
      const done = () => resolve();
      map.once('moveend', done);
    });

  useImperativeHandle(
    ref,
    () => ({
      focusPlace(locationId, animate, durationMs = 1100) {
        const map = mapRef.current;
        const place = placesRef.current.find((p) => p.location.id === locationId);
        if (!map || !place) return Promise.resolve();
        const center: [number, number] = [place.location.lng!, place.location.lat!];
        const zoom = Math.max(map.getZoom(), 3);
        if (!animate) {
          map.jumpTo({ center, zoom });
          return Promise.resolve();
        }
        const p = waitForMove(map);
        map.flyTo({ center, zoom, duration: durationMs, essential: false });
        return p;
      },
      frameSegment(segment, animate, durationMs = 1200) {
        const map = mapRef.current;
        if (!map) return Promise.resolve();
        const opts = { padding: PADDING, maxZoom: 5, duration: animate ? durationMs : 0, animate };
        const p = animate ? waitForMove(map) : Promise.resolve();
        map.fitBounds(boundsOf(segment.coordinates as [number, number][]), opts);
        return p;
      },
      setActiveRoute,
      stop() {
        mapRef.current?.stop();
      },
    }),
    [setActiveRoute],
  );

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const selectedPlace = places.find((p) => p.location.id === selectedLocationId);

  return (
    <div ref={frameRef} className="relative h-full w-full bg-map-water">
      {/* Inline style: MapLibre's unlayered CSS sets position: relative, which would beat Tailwind's layered utilities. */}
      <div ref={containerRef} style={{ position: 'absolute', inset: 0, zIndex: 0 }} />
      {!loaded && (
        <div
          className="absolute inset-0 z-10 grid place-items-center pointer-events-none"
          aria-hidden="true"
        >
          <span className="meta bg-surface/90 px-3 py-1 border border-border">
            Unfolding the historical atlas…
          </span>
        </div>
      )}
      <svg
        aria-hidden="true"
        width="44"
        height="44"
        viewBox="0 0 44 44"
        className="absolute left-3 top-3 z-10 pointer-events-none"
      >
        <circle
          cx="22"
          cy="22"
          r="19"
          fill="#F5EFE4"
          fillOpacity="0.85"
          stroke="#65584A"
          strokeWidth="1"
        />
        <path d="M22 6 L26 22 L22 38 L18 22 Z" fill="#762930" />
        <path d="M22 22 L26 22 L22 38 Z" fill="#591C24" />
        <text
          x="22"
          y="5.5"
          textAnchor="middle"
          fontSize="6"
          fontFamily="sans-serif"
          fontWeight="700"
          fill="#27231E"
        >
          N
        </text>
      </svg>
      <div
        className="absolute right-3 top-3 z-10 flex flex-col gap-1"
        role="group"
        aria-label="Map controls"
      >
        <button
          type="button"
          className="btn btn-sm bg-surface"
          aria-label="Zoom in"
          title="Zoom in"
          disabled={!loaded}
          onClick={() => mapRef.current?.zoomIn()}
        >
          <Plus aria-hidden="true" size={16} />
        </button>
        <button
          type="button"
          className="btn btn-sm bg-surface"
          aria-label="Zoom out"
          title="Zoom out"
          disabled={!loaded}
          onClick={() => mapRef.current?.zoomOut()}
        >
          <Minus aria-hidden="true" size={16} />
        </button>
        <button
          type="button"
          className="btn btn-sm bg-surface"
          aria-label="Show all visible places"
          title="Show all visible places"
          disabled={!loaded}
          onClick={() => fitAll(true)}
        >
          <LocateFixed aria-hidden="true" size={16} />
        </button>
        <button
          type="button"
          className="btn btn-sm bg-surface"
          aria-label={activeSegment ? 'Fit the selected route' : 'Centre the selected place'}
          title={activeSegment ? 'Fit the selected route' : 'Centre the selected place'}
          disabled={!loaded || (!activeSegment && !selectedPlace)}
          onClick={() => {
            const map = mapRef.current;
            if (!map) return;
            if (activeSegment)
              map.fitBounds(boundsOf(activeSegment.coordinates as [number, number][]), {
                padding: PADDING,
                maxZoom: 5,
              });
            else if (selectedPlace)
              map.easeTo({
                center: [selectedPlace.location.lng!, selectedPlace.location.lat!],
                zoom: Math.max(map.getZoom(), 3.5),
              });
          }}
        >
          <RouteIcon aria-hidden="true" size={16} />
        </button>
        {fullscreenSupported && (
          <button
            type="button"
            className="btn btn-sm bg-surface"
            aria-label={fullscreen ? 'Exit full screen' : 'Full screen map'}
            title={fullscreen ? 'Exit full screen' : 'Full screen map'}
            aria-pressed={fullscreen}
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : frameRef.current?.requestFullscreen()
            }
          >
            {fullscreen ? (
              <Minimize aria-hidden="true" size={16} />
            ) : (
              <Maximize aria-hidden="true" size={16} />
            )}
          </button>
        )}
      </div>
      <div className="absolute z-10 left-2 bottom-2 right-14 sm:right-auto bg-surface/95 border border-border px-2 py-1 font-sans text-[0.75rem] sm:text-[0.8125rem] leading-snug text-ink">
        <span className="inline-flex items-center gap-1 mr-2 whitespace-nowrap">
          <span aria-hidden="true" className="inline-block w-2.5 h-2.5 rounded-full bg-burgundy" />{' '}
          Place
        </span>
        <span className="inline-flex items-center gap-1 mr-2 whitespace-nowrap">
          <span aria-hidden="true" className="inline-block w-5 border-t-2 border-burgundy" />{' '}
          Documented path
        </span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <span
            aria-hidden="true"
            className="inline-block w-5 border-t-2 border-dashed border-burgundy"
          />{' '}
          Illustrative / path unknown
        </span>
      </div>
    </div>
  );
});
