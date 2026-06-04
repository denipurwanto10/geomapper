import { useState, useEffect } from 'react';

const FORMATS = [
  { id: 'png',     icon: '🖼️', name: 'PNG',     desc: 'Gambar HD' },
  { id: 'pdf',     icon: '📄', name: 'PDF',     desc: 'A4 cetak' },
  { id: 'geojson', icon: '🗺️', name: 'GeoJSON', desc: 'QGIS/ArcGIS' },
  { id: 'kml',     icon: '📌', name: 'KML',     desc: 'Google Earth' },
];

export default function ExportModal({ open, initialFmt = 'png', onClose, onDoExport }) {
  const [fmt,     setFmt]     = useState(initialFmt);
  const [title,   setTitle]   = useState('');
  const [size,    setSize]    = useState('2');
  const [orient,  setOrient]  = useState('landscape');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (open) setFmt(initialFmt); }, [open, initialFmt]);

  const isImg = fmt === 'png' || fmt === 'pdf';

  const handleExport = async () => {
    setLoading(true);
    try {
      await onDoExport({ fmt, title, size: parseInt(size), orient });
    } finally {
      setLoading(false);
      onClose();
    }
  };

  return (
    <div className={`modal-bg${open ? ' open' : ''}`} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">Export & Download</div>
        <div className="modal-sub">Pilih format output untuk polygon dan marker</div>
        <div className="export-opts">
          {FORMATS.map(f => (
            <div key={f.id} className={`export-card${fmt === f.id ? ' selected' : ''}`} onClick={() => setFmt(f.id)}>
              <div className="export-card-icon">{f.icon}</div>
              <div className="export-card-name">{f.name}</div>
              <div className="export-card-desc">{f.desc}</div>
            </div>
          ))}
        </div>
        <div className="export-settings">
          {isImg ? (
            <>
              <div className="field-row">
                <div className="field-label">Judul Peta (opsional)</div>
                <input className="field-input" type="text" placeholder="e.g. Wilayah Penelitian Jawa Tengah"
                  value={title} onChange={e => setTitle(e.target.value)} />
              </div>
              <div className="field-row">
                <div className="field-label">Kualitas Output</div>
                <select className="field-select" value={size} onChange={e => setSize(e.target.value)}>
                  <option value="1">Standar (1x)</option>
                  <option value="2">Tinggi (2x)</option>
                  <option value="3">Ultra HD (3x)</option>
                </select>
              </div>
              {fmt === 'pdf' && (
                <div className="field-row">
                  <div className="field-label">Orientasi PDF</div>
                  <select className="field-select" value={orient} onChange={e => setOrient(e.target.value)}>
                    <option value="landscape">Landscape (A4)</option>
                    <option value="portrait">Portrait (A4)</option>
                  </select>
                </div>
              )}
            </>
          ) : (
            <div className="field-row">
              <div className="field-label">Sistem Koordinat</div>
              <select className="field-select"><option>WGS84 (EPSG:4326) — Universal</option></select>
            </div>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn-cancel" onClick={onClose}>Batal</button>
          <button className="btn-export" disabled={loading} onClick={handleExport}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
            </svg>
            {loading ? 'Memproses...' : 'Download'}
          </button>
        </div>
      </div>
    </div>
  );
}
