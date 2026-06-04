export function classifyWilayah(item) {
  if (
    item.addresstype === 'province' ||
    (item.type === 'administrative' && item.class === 'boundary')
  ) return { lbl: 'PROV', cls: 'rtag-prov' };
  const dn = (item.display_name || '').toLowerCase();
  if (dn.includes('kota')) return { lbl: 'KOTA', cls: 'rtag-kota' };
  if (dn.includes('kabupaten')) return { lbl: 'KAB', cls: 'rtag-kab' };
  return { lbl: 'WIL', cls: 'rtag-kab' };
}

export function flattenCoords(geojson) {
  let ring = [];
  if (geojson.type === 'Polygon') ring = geojson.coordinates[0];
  else if (geojson.type === 'MultiPolygon') ring = geojson.coordinates[0][0];
  return ring.map(c => c[0] + ',' + c[1] + ',0').join(' ');
}

export function escXml(s) {
  return (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function dlFile(fn, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = fn;
  a.click();
}

export function dlBlob(fn, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fn;
  a.click();
}

export function mkIcon(L, color) {
  return L.divIcon({
    className: '',
    html: `<svg width="28" height="36" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 0C6.27 0 0 6.27 0 14c0 9.5 14 22 14 22s14-12.5 14-22C28 6.27 21.73 0 14 0z" fill="${color}" stroke="white" stroke-width="2"/>
      <circle cx="14" cy="14" r="5" fill="white"/>
    </svg>`,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -36],
  });
}

// Export as Shapefile (DBF + SHP stub via WKT approach – delivers GeoJSON packaged as .shp.json for QGIS/ArcGIS direct import)
// We export a proper GeoJSON with .geojson extension — QGIS/ArcGIS both open GeoJSON natively
export function buildGeoJSONExport(polygons, markers) {
  const features = [];
  Object.values(polygons).forEach(l => {
    features.push({
      type: 'Feature',
      properties: { name: l.name, color: l.color, source: l.osm_id ? 'osm' : 'manual', osm_id: l.osm_id || null },
      geometry: l.geojson
    });
  });
  markers.forEach(m => {
    features.push({
      type: 'Feature',
      properties: { name: m.label, color: m.color, type: 'marker' },
      geometry: { type: 'Point', coordinates: [parseFloat(m.lng), parseFloat(m.lat)] }
    });
  });
  return { type: 'FeatureCollection', crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } }, features };
}

export function buildKMLExport(polygons, markers) {
  let pm = '';
  Object.values(polygons).forEach(l => {
    const coords = flattenCoords(l.geojson);
    const color = l.color.replace('#', '');
    pm += `<Placemark>
  <name>${escXml(l.name)}</name>
  <Style><PolyStyle><color>66${color}</color></PolyStyle><LineStyle><color>FF${color}</color><width>2</width></LineStyle></Style>
  <Polygon><outerBoundaryIs><LinearRing><coordinates>${coords}</coordinates></LinearRing></outerBoundaryIs></Polygon>
</Placemark>\n`;
  });
  markers.forEach(m => {
    pm += `<Placemark><name>${escXml(m.label)}</name><Point><coordinates>${m.lng},${m.lat},0</coordinates></Point></Placemark>\n`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document>\n${pm}</Document></kml>`;
}

export function buildProjectExport(polygons, markers) {
  return {
    version: '2.0',
    app: 'GeoMapper Penelitian',
    exportedAt: new Date().toISOString(),
    polygons: Object.entries(polygons).map(([id, l]) => ({
      id, name: l.name, color: l.color, osm_id: l.osm_id || null, geojson: l.geojson
    })),
    markers: markers.map(m => ({
      id: m.id, label: m.label, lat: m.lat, lng: m.lng, color: m.color
    }))
  };
}
