const SEED_ISOBATH_QUERY_URL =
  "https://mapprod2.environment.nsw.gov.au/arcgis/rest/services/Coastal_Marine/NSW_Marine_Lidar_Bathymetry_Data_2018/MapServer/0/query";


// Sequential depth ramps (shallow → deep), one per theme so the contours read
// on both the dark night chart and the light day map.
const DEPTH_RAMPS = {
  night: ["#E8EEC4", "#BDE6DA", "#92D5D5", "#70C1D1", "#5AA8CD", "#5190C6", "#5279BB", "#5A66AD", "#61579C", "#684B89"],
  day: ["#9A8838", "#3F9C8E", "#2A93A3", "#2182A2", "#1F719D", "#245F97", "#2B4E8C", "#323F7F", "#37326E", "#3B275E"]
};

export function getIsobathColor(contour, dark = true) {
  const ramp = dark ? DEPTH_RAMPS.night : DEPTH_RAMPS.day;
  const step = Math.round(Math.abs(Number(contour)) / 5);
  return ramp[Math.min(Math.max(step, 0), ramp.length - 1)];
}

export function getIsobathWeight(contour) {
  return Math.abs(Math.round(Number(contour))) % 10 === 0 ? 2.6 : 1.8;
}

export async function fetchIsobaths(bounds, signal) {
  const params = new URLSearchParams({
    f: "geojson",
    where: "1=1",
    outFields: "Contour",
    returnGeometry: "true",
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    outSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    geometry: JSON.stringify({
      xmin: bounds.getWest(),
      ymin: bounds.getSouth(),
      xmax: bounds.getEast(),
      ymax: bounds.getNorth(),
      spatialReference: { wkid: 4326 }
    })
  });

  const response = await fetch(`${SEED_ISOBATH_QUERY_URL}?${params}`, { signal });
  if (!response.ok) throw new Error("Unable to fetch isobaths");
  return response.json();
}

export function getContourValue(feature) {
  return Number(
    feature?.properties?.Contour ??
      feature?.properties?.contour ??
      feature?.properties?.CONTOUR ??
      0
  );
}

export function getFeatureLabelCoordinate(feature) {
  const geometry = feature?.geometry;
  if (!geometry) return null;

  const line =
    geometry.type === "LineString"
      ? geometry.coordinates
      : geometry.type === "MultiLineString"
        ? geometry.coordinates?.find((candidate) => candidate?.length > 1)
        : null;

  if (!line?.length) return null;
  const coordinate = line[Math.floor(line.length / 2)];
  return coordinate ? [coordinate[1], coordinate[0]] : null;
}
