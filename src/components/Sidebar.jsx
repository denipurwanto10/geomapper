import { useState, useRef } from 'react';
import { classifyWilayah } from '../utils/geo';

const POLY_COLORS  = ['#0f5132', '#0d6efd', '#dc3545', '#fd7e14', '#6f42c1', '#20c997', '#ffc107', '#e83e8c'];
const MARK_COLORS  = ['#dc3545', '#0f5132', '#0d6efd', '#fd7e14', '#6f42c1'];

export default function Sidebar({
  open, onExport, onExportGeoJSON, onExportKML, onSaveProject, onOpenProject,
  polygons, markers,
  polyColor, onPolyColor,
  markColor, onMarkColor,
  markerMode, onToggleMarkerMode,
  drawMode, onToggleDrawMode,
  onRemoveLayer, onZoomLayer,
  onRemoveMarker,
  onAddWilayah,
}) {
  const [tab,         setTab]         = useState('search');
  const [query,       setQuery]       = useState('');
  const [results,     setResults]     = useState([]);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef(null);

  const handleSearch = (val) => {
    setQuery(val);
    if (searchRef.current) clearTimeout(searchRef.current);
    if (!val.trim() || val.length < 2) { setShowResults(false); return; }
    searchRef.current = setTimeout(async () => {
      try {
        const url  = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(val + ' Indonesia')}&format=json&polygon_geojson=1&addressdetails=1&limit=8&countrycodes=id`;
        const data = await fetch(url, { headers: { 'Accept-Language': 'id' } }).then(r => r.json());
        setResults(data.filter(d => d.geojson && ['Polygon', 'MultiPolygon'].includes(d.geojson.type)));
        setShowResults(true);
      } catch { setShowResults(false); }
    }, 380);
  };

  const pickResult = (item) => { onAddWilayah(item); setQuery(''); setShowResults(false); };

  const polyKeys = Object.keys(polygons);
  const totalLayers = polyKeys.length + markers.length;

  return (
    <div className={`sidebar${open ? '' : ' collapsed'}`}>
      <div className="sidebar-nav">
        {[
          { id: 'search', label: 'Cari',   icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> },
          { id: 'draw',   label: 'Gambar', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg> },
          { id: 'layer',  label: 'Layer',  icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>, badge: polyKeys.length },
          { id: 'marker', label: 'Marker', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>, badge: markers.length },
          { id: 'export', label: 'Export', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg> },
        ].map(t => (
          <button key={t.id} className={`snav-btn${tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)}>
            {t.icon}
            {t.label}
            {t.badge > 0 && <span className="badge">{t.badge}</span>}
          </button>
        ))}
      </div>

      {/* SEARCH TAB */}
      <div className={`sidebar-panel${tab === 'search' ? ' active' : ''}`}>
        <div>
          <div className="slabel">Cari Wilayah Indonesia</div>
          <div className="search-box">
            <span className="si"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></span>
            <input type="text" value={query} placeholder="Provinsi / Kabupaten / Kota..." autoComplete="off" onChange={e => handleSearch(e.target.value)} />
          </div>
          {showResults && (
            <div className="results-drop">
              {results.length === 0 ? (
                <div className="result-row" style={{ color: 'var(--text-3)' }}>Tidak ditemukan polygon wilayah</div>
              ) : results.map((item, i) => {
                const t = classifyWilayah(item);
                return (
                  <div key={i} className="result-row" onClick={() => pickResult(item)}>
                    <span className={`rtag ${t.cls}`}>{t.lbl}</span>
                    <span>{item.display_name.split(',').slice(0, 3).join(', ')}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <hr className="divider" />
        <div>
          <div className="slabel">Warna Polygon</div>
          <div className="swatch-row">
            {POLY_COLORS.map(c => (
              <div key={c} className={`swatch${polyColor === c ? ' on' : ''}`} style={{ background: c }} onClick={() => onPolyColor(c)} />
            ))}
            <input type="color" value={polyColor} style={{ width: 22, height: 22, border: '2px solid var(--border)', borderRadius: 5, cursor: 'pointer', padding: 1 }} onChange={e => onPolyColor(e.target.value)} />
          </div>
        </div>
        <hr className="divider" />
        <div className="info-note">
          <b>Cara Pakai:</b><br />
          1. Ketik nama wilayah → pilih hasil<br />
          2. Polygon otomatis tampil di peta<br />
          3. Tab <b>Gambar</b> untuk buat polygon manual<br />
          4. Simpan project via tombol atas
        </div>
      </div>

      {/* DRAW TAB */}
      <div className={`sidebar-panel${tab === 'draw' ? ' active' : ''}`}>
        <div className="slabel">Buat Polygon Manual</div>
        <div style={{ marginBottom: 12 }}>
          <div className="draw-info-card">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{width:32,height:32,opacity:0.5}}>
              <polygon points="3 20 3 4 13 4 21 12 21 20 3 20"/>
            </svg>
            <div>
              <div style={{fontWeight:600, fontSize:13}}>Gambar di Peta</div>
              <div style={{fontSize:11.5, color:'var(--text-3)', marginTop:2}}>Klik untuk titik sudut, double-klik untuk menutup polygon</div>
            </div>
          </div>
        </div>
        <button className={`draw-mode-btn${drawMode ? ' active' : ''}`} onClick={onToggleDrawMode}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 20h9M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>
          </svg>
          {drawMode ? '⏹ Stop Menggambar' : '✏️ Mulai Menggambar'}
        </button>
        <hr className="divider" />
        <div>
          <div className="slabel">Warna Polygon</div>
          <div className="swatch-row">
            {POLY_COLORS.map(c => (
              <div key={c} className={`swatch${polyColor === c ? ' on' : ''}`} style={{ background: c }} onClick={() => onPolyColor(c)} />
            ))}
            <input type="color" value={polyColor} style={{ width: 22, height: 22, border: '2px solid var(--border)', borderRadius: 5, cursor: 'pointer', padding: 1 }} onChange={e => onPolyColor(e.target.value)} />
          </div>
        </div>
        <hr className="divider" />
        <div className="info-note">
          <b>Tips:</b><br />
          • Klik titik pertama lagi untuk menutup<br />
          • Double-klik untuk selesai otomatis<br />
          • Tekan <kbd>Esc</kbd> untuk batal<br />
          • Polygon tersimpan di tab Layer
        </div>
      </div>

      {/* LAYER TAB */}
      <div className={`sidebar-panel${tab === 'layer' ? ' active' : ''}`}>
        <div className="stat-grid">
          <div className="stat-box"><div className="stat-n">{polyKeys.length}</div><div className="stat-l">Polygon</div></div>
          <div className="stat-box"><div className="stat-n">{markers.length}</div><div className="stat-l">Marker</div></div>
        </div>
        {polyKeys.length === 0 ? (
          <div className="empty"><div className="empty-icon">🗂️</div>Belum ada layer polygon</div>
        ) : polyKeys.map(id => {
          const l = polygons[id];
          const isManual = id.startsWith('drw_');
          return (
            <div key={id} className="layer-item">
              <div className="ldot" style={{ background: l.color }} />
              <div className="linfo">
                <div className="lname">{l.name}</div>
                <div className="lmeta">{isManual ? '✏️ Manual' : `OSM ${l.osm_id}`}</div>
              </div>
              <div className="lactions">
                <button className="ibtn zoom" onClick={() => onZoomLayer(id)} title="Zoom ke layer">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
                </button>
                <button className="ibtn" onClick={() => onRemoveLayer(id)} title="Hapus">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* MARKER TAB */}
      <div className={`sidebar-panel${tab === 'marker' ? ' active' : ''}`}>
        <div>
          <div className="slabel">Mode Penempatan</div>
          <button className={`mode-btn${markerMode ? ' on' : ''}`} onClick={onToggleMarkerMode}>
            <div className="mode-dot" style={{ background: markColor }} />
            <span>{markerMode ? 'Aktif — klik peta untuk pin' : 'Klik untuk tambah marker'}</span>
          </button>
        </div>
        <hr className="divider" />
        <div>
          <div className="slabel">Warna Marker</div>
          <div className="swatch-row">
            {MARK_COLORS.map(c => (
              <div key={c} className={`swatch${markColor === c ? ' on' : ''}`} style={{ background: c }} onClick={() => onMarkColor(c)} />
            ))}
          </div>
        </div>
        <hr className="divider" />
        <div>
          <div className="slabel">Daftar Marker ({markers.length})</div>
          {markers.length === 0 ? (
            <div className="empty"><div className="empty-icon">📍</div>Belum ada marker</div>
          ) : markers.map(m => (
            <div key={m.id} className="marker-row">
              <div style={{ width: 9, height: 9, borderRadius: '50%', background: m.color, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.label}</div>
                <div className="marker-row-coord">{parseFloat(m.lat).toFixed(5)}, {parseFloat(m.lng).toFixed(5)}</div>
              </div>
              <button className="ibtn" onClick={() => onRemoveMarker(m.id)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* EXPORT TAB */}
      <div className={`sidebar-panel${tab === 'export' ? ' active' : ''}`}>
        <div className="slabel">Simpan & Export</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[
            { icon: '💾', label: 'Simpan Project', desc: 'File .json untuk dibuka kembali', action: onSaveProject, accent: true },
            { icon: '📂', label: 'Buka Project',   desc: 'Muat file project tersimpan', action: onOpenProject },
          ].map((item, i) => (
            <button key={i} className={`mode-btn${item.accent ? ' on' : ''}`} style={{ justifyContent: 'flex-start' }} onClick={item.action}>
              <span style={{ fontSize: 18 }}>{item.icon}</span>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 600, fontSize: 12.5 }}>{item.label}</div>
                <div style={{ fontSize: 10.5, color: 'var(--text-3)' }}>{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
        <hr className="divider" />
        <div className="slabel">Export Data GIS</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[
            { icon: '🗺️', label: 'GeoJSON (QGIS/ArcGIS)', desc: 'WGS84 EPSG:4326 — buka langsung', action: onExportGeoJSON },
            { icon: '📌', label: 'KML', desc: 'Google Earth / Maps / ArcGIS', action: onExportKML },
          ].map((item, i) => (
            <button key={i} className="mode-btn" style={{ justifyContent: 'flex-start' }} onClick={item.action}>
              <span style={{ fontSize: 18 }}>{item.icon}</span>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 600, fontSize: 12.5 }}>{item.label}</div>
                <div style={{ fontSize: 10.5, color: 'var(--text-3)' }}>{item.desc}</div>
              </div>
            </button>
          ))}
        </div>
        <hr className="divider" />
        <div className="info-note">
          <b>Kompatibilitas GIS:</b><br />
          • GeoJSON → QGIS: <i>Layer › Add Layer › GeoJSON</i><br />
          • GeoJSON → ArcGIS: <i>Add Data › GeoJSON</i><br />
          • KML → ArcGIS Pro: <i>Conversion Tools › KML to Layer</i>
        </div>
      </div>
    </div>
  );
}
