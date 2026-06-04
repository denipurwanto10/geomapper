import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet-draw';
import 'leaflet-draw/dist/leaflet.draw.css';
import { mkIcon } from '../utils/geo';

const BASEMAPS = {
  osm:  { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',                                             attribution: '© OpenStreetMap',  maxZoom: 19 },
  sat:  { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',  attribution: '© Esri',           maxZoom: 19 },
  topo: { url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',                                              attribution: '© OpenTopoMap',    maxZoom: 17 },
  dark: { url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',                                  attribution: '© CartoDB',        maxZoom: 19 },
};

export default function MapView({
  mapRef, polygonsRef, markersRef,
  markerMode, markColor, polyColor,
  drawMode, onDrawModeChange,
  onManualPolygonAdded,
  onMarkerAdded, onRemoveLayer, onRemoveMarker,
  basemap, onBasemapChange,
}) {
  const containerRef  = useRef(null);
  const tileLayerRef  = useRef(null);
  const currentBM     = useRef('osm');
  const drawControlRef = useRef(null);
  const drawnLayerRef  = useRef(null);
  const drawHandlerRef = useRef(null);

  // ── Init map ──────────────────────────────────────────────────
  useEffect(() => {
    const map = L.map(containerRef.current, { zoomControl: true }).setView([-2.5, 118], 5);
    mapRef.current = map;

    const bm = BASEMAPS.osm;
    tileLayerRef.current = L.tileLayer(bm.url, { attribution: bm.attribution, maxZoom: bm.maxZoom }).addTo(map);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

    // FeatureGroup for drawn shapes
    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
    drawnLayerRef.current = drawnItems;

    return () => { map.remove(); };
  }, []);

  // ── Basemap switching ─────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !tileLayerRef.current) return;
    if (basemap === currentBM.current) return;
    const map = mapRef.current;
    map.removeLayer(tileLayerRef.current);
    const bm = BASEMAPS[basemap] || BASEMAPS.osm;
    tileLayerRef.current = L.tileLayer(bm.url, { attribution: bm.attribution, maxZoom: bm.maxZoom }).addTo(map);
    currentBM.current = basemap;
  }, [basemap]);

  // ── Draw polygon mode ─────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !drawnLayerRef.current) return;

    // Clean previous handler
    if (drawHandlerRef.current) {
      try { drawHandlerRef.current.disable(); } catch (_) {}
      drawHandlerRef.current = null;
    }

    if (!drawMode) {
      map.getContainer().style.cursor = markerMode ? 'crosshair' : '';
      return;
    }

    map.getContainer().style.cursor = 'crosshair';

    const color = polyColor || '#0f5132';
    const handler = new L.Draw.Polygon(map, {
      shapeOptions: {
        color, weight: 2.5, fillColor: color, fillOpacity: 0.2, opacity: 0.9,
      },
      showArea: true,
      metric: true,
    });
    handler.enable();
    drawHandlerRef.current = handler;

    const onCreated = (e) => {
      if (e.layerType !== 'polygon') return;
      const layer = e.layer;

      // Build GeoJSON from drawn layer
      const latlngs = layer.getLatLngs()[0];
      const coordinates = [...latlngs.map(ll => [ll.lng, ll.lat])];
      // Close the ring
      if (coordinates.length && (coordinates[0][0] !== coordinates[coordinates.length - 1][0])) {
        coordinates.push(coordinates[0]);
      }
      const geojson = { type: 'Polygon', coordinates: [coordinates] };

      const id = 'drw_' + Date.now();
      const name = 'Polygon Manual ' + (Object.keys(polygonsRef.current || {}).filter(k => k.startsWith('drw_')).length + 1);

      const styledLayer = L.geoJSON(geojson, {
        style: { color, weight: 2.5, fillColor: color, fillOpacity: 0.2, opacity: 0.9 },
      }).addTo(map);

      styledLayer.bindPopup(`
        <div class="pop-title">${name}</div>
        <div class="pop-meta">Polygon Manual · ${latlngs.length} titik</div>
        <div class="pop-actions">
          <button class="pop-btn del" id="del-${id}">🗑 Hapus</button>
        </div>
      `);
      styledLayer.on('popupopen', () => {
        const btn = document.getElementById('del-' + id);
        if (btn) btn.onclick = () => onRemoveLayer(id);
      });

      onManualPolygonAdded({ id, layer: styledLayer, name, color, geojson });
      onDrawModeChange(false);
    };

    map.on(L.Draw.Event.CREATED, onCreated);
    return () => {
      map.off(L.Draw.Event.CREATED, onCreated);
      if (drawHandlerRef.current) {
        try { drawHandlerRef.current.disable(); } catch (_) {}
        drawHandlerRef.current = null;
      }
    };
  }, [drawMode, polyColor]);

  // ── Marker click mode ─────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!drawMode) {
      map.getContainer().style.cursor = markerMode ? 'crosshair' : '';
    }

    const handler = (e) => {
      if (!markerMode || drawMode) return;
      const id = 'mrk_' + Date.now();
      const lat = e.latlng.lat.toFixed(6);
      const lng = e.latlng.lng.toFixed(6);
      const color = markColor;
      const count = (markersRef.current?.length || 0) + 1;
      const label = 'Marker ' + count;
      const m = L.marker(e.latlng, { icon: mkIcon(L, color) }).addTo(map);

      m.bindPopup(`
        <div class="pop-title">${label}</div>
        <div class="pop-meta">📍 ${lat}, ${lng}</div>
        <div class="pop-actions">
          <button class="pop-btn del" id="del-${id}">🗑 Hapus</button>
        </div>
      `).openPopup();

      m.on('popupopen', () => {
        const btn = document.getElementById('del-' + id);
        if (btn) btn.onclick = () => onRemoveMarker(id);
      });

      onMarkerAdded({ id, marker: m, label, lat, lng, color });
    };

    map.on('click', handler);
    return () => { map.off('click', handler); };
  }, [markerMode, markColor, drawMode]);

  return (
    <div style={{ flex: 1, position: 'relative' }}>
      <div ref={containerRef} id="map" style={{ width: '100%', height: '100%' }} />

      {/* Draw mode indicator */}
      {drawMode && (
        <div className="draw-hint">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{width:14,height:14}}>
            <path d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>
          </svg>
          Klik untuk titik · Double-klik untuk selesai · Esc untuk batal
        </div>
      )}

      {/* Basemap panel */}
      <div className="basemap-panel">
        <div style={{ fontSize: 9.5, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.6px', padding: '0 4px 4px' }}>Basemap</div>
        {[
          { id: 'osm',  label: 'Street',    cls: '' },
          { id: 'sat',  label: 'Satellite', cls: 'sat' },
          { id: 'topo', label: 'Topo',      cls: 'topo' },
          { id: 'dark', label: 'Dark',      cls: 'dark' },
        ].map(b => (
          <div key={b.id} className={`bmap-opt${basemap === b.id ? ' active' : ''}`} onClick={() => onBasemapChange(b.id)}>
            <div className={`bmap-thumb ${b.cls}`} />
            {b.label}
          </div>
        ))}
      </div>
    </div>
  );
}
