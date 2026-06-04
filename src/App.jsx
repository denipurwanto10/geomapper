import { useState, useRef, useCallback } from 'react';
import L from 'leaflet';
import jsPDF from 'jspdf';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import MapView from './components/MapView';
import ExportModal from './components/ExportModal';
import ToastPile from './components/ToastPile';
import { useToast } from './hooks/useToast';
import { dlFile, dlBlob, mkIcon, buildGeoJSONExport, buildKMLExport, buildProjectExport } from './utils/geo';

export default function App() {
  const mapRef      = useRef(null);
  const polygonsRef = useRef({});
  const markersRef  = useRef([]);

  const [polygons,    setPolygons]    = useState({});
  const [markers,     setMarkers]     = useState([]);
  const [polyColor,   setPolyColor]   = useState('#0f5132');
  const [markColor,   setMarkColor]   = useState('#dc3545');
  const [markerMode,  setMarkerMode]  = useState(false);
  const [drawMode,    setDrawMode]    = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [basemap,     setBasemap]     = useState('osm');
  const [exportModal, setExportModal] = useState({ open: false, fmt: 'png' });
  const [loading,     setLoading]     = useState(true);

  const { toasts, toast } = useToast();

  const syncPolygons = (p) => { polygonsRef.current = p; setPolygons({ ...p }); };
  const syncMarkers  = (m) => { markersRef.current  = [...m]; setMarkers([...m]); };

  // ── ADD WILAYAH (from search) ─────────────────────────────────
  const addWilayahWithColor = useCallback((item) => {
    const map = mapRef.current;
    if (!map) return;
    const id    = 'wil_' + Date.now();
    const name  = item.display_name.split(',').slice(0, 2).join(', ');
    const color = polyColor;
    const layer = L.geoJSON(item.geojson, {
      style: { color, weight: 2.5, fillColor: color, fillOpacity: 0.2, opacity: 0.9 },
    }).addTo(map);

    layer.bindPopup(`
      <div class="pop-title">${name}</div>
      <div class="pop-meta">Tipe: ${item.type || 'Wilayah'} · OSM: ${item.osm_id}</div>
      <div class="pop-actions"><button class="pop-btn del" id="del-${id}">🗑 Hapus</button></div>
    `);
    layer.on('popupopen', () => {
      const btn = document.getElementById('del-' + id);
      if (btn) btn.onclick = () => removeLayer(id);
    });
    map.fitBounds(layer.getBounds(), { padding: [40, 40] });
    syncPolygons({ ...polygonsRef.current, [id]: { layer, name, color, osm_id: item.osm_id, geojson: item.geojson } });
    toast('✓ ' + name.substring(0, 30) + ' ditambahkan', 'ok');
  }, [polyColor]);

  // ── ADD MANUAL POLYGON ───────────────────────────────────────
  const handleManualPolygonAdded = useCallback(({ id, layer, name, color, geojson }) => {
    syncPolygons({ ...polygonsRef.current, [id]: { layer, name, color, osm_id: null, geojson } });
    toast('✓ ' + name + ' ditambahkan', 'ok');
  }, []);

  // ── REMOVE LAYER ─────────────────────────────────────────────
  const removeLayer = useCallback((id) => {
    const p = polygonsRef.current;
    if (p[id]) {
      mapRef.current?.removeLayer(p[id].layer);
      const next = { ...p };
      delete next[id];
      syncPolygons(next);
      mapRef.current?.closePopup();
      toast('Layer dihapus');
    }
  }, []);

  // ── ZOOM LAYER ───────────────────────────────────────────────
  const zoomLayer = useCallback((id) => {
    const p = polygonsRef.current;
    if (p[id]) mapRef.current?.fitBounds(p[id].layer.getBounds(), { padding: [40, 40] });
  }, []);

  // ── MARKER ADDED ─────────────────────────────────────────────
  const handleMarkerAdded = useCallback((m) => {
    syncMarkers([...markersRef.current, m]);
    toast('📍 ' + m.label + ' ditambahkan');
  }, []);

  // ── REMOVE MARKER ────────────────────────────────────────────
  const removeMarker = useCallback((id) => {
    const idx = markersRef.current.findIndex(m => m.id === id);
    if (idx !== -1) {
      mapRef.current?.removeLayer(markersRef.current[idx].marker);
      mapRef.current?.closePopup();
      syncMarkers(markersRef.current.filter(m => m.id !== id));
    }
  }, []);

  // ── CLEAR ALL ────────────────────────────────────────────────
  const clearAll = useCallback(() => {
    if (!confirm('Hapus semua polygon dan marker?')) return;
    Object.values(polygonsRef.current).forEach(p => mapRef.current?.removeLayer(p.layer));
    markersRef.current.forEach(m => mapRef.current?.removeLayer(m.marker));
    syncPolygons({});
    syncMarkers([]);
    toast('Semua data dihapus');
  }, []);

  // ── EXPORT GEOJSON ───────────────────────────────────────────
  const exportGeoJSON = useCallback(() => {
    const polys = polygonsRef.current;
    const mkrs  = markersRef.current;
    if (!Object.keys(polys).length && !mkrs.length) { toast('Tidak ada data untuk diekspor', 'err'); return; }
    const fc = buildGeoJSONExport(polys, mkrs);
    dlFile('penelitian.geojson', JSON.stringify(fc, null, 2));
    toast('✓ GeoJSON diunduh (QGIS/ArcGIS ready)', 'ok');
  }, []);

  // ── EXPORT KML ───────────────────────────────────────────────
  const exportKML = useCallback(() => {
    const polys = polygonsRef.current;
    const mkrs  = markersRef.current;
    if (!Object.keys(polys).length && !mkrs.length) { toast('Tidak ada data untuk diekspor', 'err'); return; }
    dlFile('penelitian.kml', buildKMLExport(polys, mkrs));
    toast('✓ KML diunduh', 'ok');
  }, []);

  // ── SAVE PROJECT ─────────────────────────────────────────────
  const saveProject = useCallback(() => {
    const polys = polygonsRef.current;
    const mkrs  = markersRef.current;
    if (!Object.keys(polys).length && !mkrs.length) { toast('Tidak ada data untuk disimpan', 'err'); return; }
    const proj = buildProjectExport(polys, mkrs);
    dlFile('project.geomapper.json', JSON.stringify(proj, null, 2));
    toast('✓ Project disimpan', 'ok');
  }, []);

  // ── OPEN PROJECT ─────────────────────────────────────────────
  const openProject = useCallback(() => {
    const input = document.createElement('input');
    input.type   = 'file';
    input.accept = '.json,.geomapper.json';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const proj = JSON.parse(text);
        if (!proj.polygons || !proj.markers) { toast('File project tidak valid', 'err'); return; }

        // Clear existing
        Object.values(polygonsRef.current).forEach(p => mapRef.current?.removeLayer(p.layer));
        markersRef.current.forEach(m => mapRef.current?.removeLayer(m.marker));

        const map   = mapRef.current;
        const newPolys = {};

        proj.polygons.forEach(p => {
          const color = p.color || '#0f5132';
          const layer = L.geoJSON(p.geojson, {
            style: { color, weight: 2.5, fillColor: color, fillOpacity: 0.2, opacity: 0.9 },
          }).addTo(map);
          layer.bindPopup(`
            <div class="pop-title">${p.name}</div>
            <div class="pop-meta">${p.osm_id ? 'OSM ' + p.osm_id : 'Polygon Manual'}</div>
            <div class="pop-actions"><button class="pop-btn del" id="del-${p.id}">🗑 Hapus</button></div>
          `);
          layer.on('popupopen', () => {
            const btn = document.getElementById('del-' + p.id);
            if (btn) btn.onclick = () => removeLayer(p.id);
          });
          newPolys[p.id] = { layer, name: p.name, color, osm_id: p.osm_id, geojson: p.geojson };
        });

        const newMarkers = proj.markers.map(m => {
          const color  = m.color || '#dc3545';
          const latlng = L.latLng(parseFloat(m.lat), parseFloat(m.lng));
          const mk     = L.marker(latlng, { icon: mkIcon(L, color) }).addTo(map);
          mk.bindPopup(`<div class="pop-title">${m.label}</div><div class="pop-meta">📍 ${m.lat}, ${m.lng}</div><div class="pop-actions"><button class="pop-btn del" id="del-${m.id}">🗑 Hapus</button></div>`);
          mk.on('popupopen', () => {
            const btn = document.getElementById('del-' + m.id);
            if (btn) btn.onclick = () => removeMarker(m.id);
          });
          return { id: m.id, marker: mk, label: m.label, lat: m.lat, lng: m.lng, color };
        });

        syncPolygons(newPolys);
        syncMarkers(newMarkers);

        // Zoom to content
        const allLayers = Object.values(newPolys).map(p => p.layer);
        if (allLayers.length) {
          const group = L.featureGroup(allLayers);
          map.fitBounds(group.getBounds(), { padding: [40, 40] });
        }
        toast('✓ Project berhasil dibuka', 'ok');
      } catch (err) {
        toast('Gagal membaca project: ' + err.message, 'err');
      }
    };
    input.click();
  }, []);

  // ── EXPORT PNG/PDF ───────────────────────────────────────────
  const doExport = useCallback(async ({ fmt, title, size, orient }) => {
    if (fmt === 'geojson') { exportGeoJSON(); return; }
    if (fmt === 'kml')     { exportKML();     return; }
    if (fmt === 'project') { saveProject();   return; }

    const map = mapRef.current;
    if (!map) { toast('Peta belum siap', 'err'); return; }

    const ts       = new Date().toISOString().slice(0, 10);
    const safeName = (title || 'peta-penelitian').replace(/\s+/g, '-').toLowerCase();

    try {
      const leafletImage = (await import('leaflet-image')).default;
      await new Promise((resolve, reject) => {
        leafletImage(map, async (err, canvas) => {
          if (err) { reject(err); return; }
          try {
            const finalCanvas    = document.createElement('canvas');
            const scale          = size || 2;
            finalCanvas.width    = canvas.width  * scale;
            finalCanvas.height   = canvas.height * scale;
            const ctx            = finalCanvas.getContext('2d');
            ctx.scale(scale, scale);
            ctx.drawImage(canvas, 0, 0);

            const W = canvas.width, H = canvas.height;

            // Attribution
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.fillRect(8, H - 22, 270, 18);
            ctx.fillStyle = '#4a5e4a';
            ctx.font = '10px sans-serif';
            ctx.fillText('© GeoMapper · OpenStreetMap Contributors · WGS84', 12, H - 9);

            // North arrow
            const nx = W - 52, ny = H - 72;
            ctx.fillStyle = 'rgba(255,255,255,0.92)';
            ctx.beginPath(); ctx.roundRect(nx, ny, 42, 62, 6); ctx.fill();
            ctx.strokeStyle = 'rgba(0,0,0,0.1)'; ctx.lineWidth = 0.5 / scale; ctx.stroke();
            ctx.fillStyle = '#0f5132';
            ctx.beginPath(); ctx.moveTo(nx+21,ny+8); ctx.lineTo(nx+28,ny+28); ctx.lineTo(nx+21,ny+24); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'white'; ctx.strokeStyle = '#0f5132'; ctx.lineWidth = 0.5/scale;
            ctx.beginPath(); ctx.moveTo(nx+21,ny+8); ctx.lineTo(nx+14,ny+28); ctx.lineTo(nx+21,ny+24); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#0f5132'; ctx.font = `bold 11px sans-serif`; ctx.textAlign = 'center';
            ctx.fillText('N', nx+21, ny+54); ctx.textAlign = 'left';

            // Title
            if (title) {
              const tw = ctx.measureText(title).width + 40, tx = (W-tw)/2, ty = 10;
              ctx.fillStyle = 'rgba(255,255,255,0.92)';
              ctx.beginPath(); ctx.roundRect(tx, ty, tw, 30, 15); ctx.fill();
              ctx.strokeStyle = 'rgba(15,81,50,0.2)'; ctx.lineWidth = 1/scale; ctx.stroke();
              ctx.fillStyle = '#1a2e1a'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
              ctx.fillText(title, W/2, ty+20); ctx.textAlign = 'left';
            }

            if (fmt === 'png') {
              finalCanvas.toBlob(blob => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `${safeName}-${ts}.png`;
                a.click();
                toast('✓ PNG berhasil diunduh', 'ok');
                resolve();
              }, 'image/png');
            } else {
              // PDF
              const isLand = orient === 'landscape';
              const pdf    = new jsPDF({ orientation: orient, unit: 'mm', format: 'a4' });
              const pgW    = isLand ? 297 : 210, pgH = isLand ? 210 : 297;
              const margin = 12;

              pdf.setFillColor(15, 81, 50);
              pdf.rect(0, 0, pgW, 16, 'F');
              pdf.setTextColor(255, 255, 255);
              pdf.setFontSize(11); pdf.setFont('helvetica', 'bold');
              pdf.text('GeoMapper Penelitian — Wilayah Indonesia', margin, 10.5);
              pdf.setFontSize(7); pdf.setFont('helvetica', 'normal');
              pdf.text(`${new Date().toLocaleString('id-ID')}`, pgW - margin, 10.5, { align: 'right' });

              if (title) {
                pdf.setFillColor(240, 248, 240); pdf.rect(0, 16, pgW, 10, 'F');
                pdf.setTextColor(15, 81, 50); pdf.setFontSize(9); pdf.setFont('helvetica', 'bold');
                pdf.text(title, pgW/2, 22.5, { align: 'center' });
              }

              const yStart = title ? 28 : 18;
              const imgH   = pgH - yStart - margin, imgW = pgW - margin*2;
              pdf.addImage(finalCanvas.toDataURL('image/jpeg', 0.95), 'JPEG', margin, yStart, imgW, imgH);

              pdf.setFillColor(240, 248, 240); pdf.rect(0, pgH - 8, pgW, 8, 'F');
              pdf.setTextColor(74, 94, 74); pdf.setFontSize(6); pdf.setFont('helvetica', 'normal');
              pdf.text('© Data: OpenStreetMap · WGS84 (EPSG:4326)', margin, pgH - 3);
              pdf.text(`Polygon: ${Object.keys(polygonsRef.current).length} · Marker: ${markersRef.current.length}`, pgW - margin, pgH - 3, { align: 'right' });

              pdf.save(`${safeName}-${ts}.pdf`);
              toast('✓ PDF berhasil diunduh', 'ok');
              resolve();
            }
          } catch (e) { reject(e); }
        });
      });
    } catch (e) {
      console.error(e);
      toast('Export gagal: ' + (e.message || e), 'err');
    }
  }, []);

  setTimeout(() => setLoading(false), 900);

  const toggleDrawMode = useCallback(() => {
    setDrawMode(d => {
      if (!d) {
        setMarkerMode(false);
        toast('Mode gambar aktif. Klik untuk titik, double-klik selesai.');
      }
      return !d;
    });
  }, []);

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {loading && (
        <div className="loading-screen">
          <div className="spin" />
          <div className="loading-text">Memuat GeoMapper...</div>
        </div>
      )}

      <Header
        onExport={(fmt) => setExportModal({ open: true, fmt: fmt || 'png' })}
        onExportGeoJSON={exportGeoJSON}
        onExportKML={exportKML}
        onSaveProject={saveProject}
        onOpenProject={openProject}
        onClearAll={clearAll}
      />

      <div className="workspace">
        <button
          className={`sidebar-toggle${sidebarOpen ? '' : ' collapsed'}`}
          onClick={() => {
            setSidebarOpen(o => !o);
            setTimeout(() => mapRef.current?.invalidateSize(), 270);
          }}
          title="Toggle Panel"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d={sidebarOpen ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'} />
          </svg>
        </button>

        <Sidebar
          open={sidebarOpen}
          onExport={(fmt) => setExportModal({ open: true, fmt })}
          onExportGeoJSON={exportGeoJSON}
          onExportKML={exportKML}
          onSaveProject={saveProject}
          onOpenProject={openProject}
          polygons={polygons}
          markers={markers}
          polyColor={polyColor}
          onPolyColor={setPolyColor}
          markColor={markColor}
          onMarkColor={setMarkColor}
          markerMode={markerMode}
          onToggleMarkerMode={() => {
            setMarkerMode(m => {
              if (!m) { setDrawMode(false); toast('Mode marker aktif. Klik di peta!'); }
              return !m;
            });
          }}
          drawMode={drawMode}
          onToggleDrawMode={toggleDrawMode}
          onRemoveLayer={removeLayer}
          onZoomLayer={zoomLayer}
          onRemoveMarker={removeMarker}
          onAddWilayah={addWilayahWithColor}
        />

        <MapView
          mapRef={mapRef}
          polygonsRef={polygonsRef}
          markersRef={markersRef}
          markerMode={markerMode}
          markColor={markColor}
          polyColor={polyColor}
          drawMode={drawMode}
          onDrawModeChange={setDrawMode}
          onManualPolygonAdded={handleManualPolygonAdded}
          onMarkerAdded={handleMarkerAdded}
          onRemoveLayer={removeLayer}
          onRemoveMarker={removeMarker}
          basemap={basemap}
          onBasemapChange={setBasemap}
        />
      </div>

      <ExportModal
        open={exportModal.open}
        initialFmt={exportModal.fmt}
        onClose={() => setExportModal(e => ({ ...e, open: false }))}
        onDoExport={doExport}
      />

      <ToastPile toasts={toasts} />
    </div>
  );
}
