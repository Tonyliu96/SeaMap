import fs from "node:fs/promises";
import path from "node:path";
import proj4 from "proj4";
import shapefile from "shapefile";

const root = process.cwd();
const inputDir = path.join(root, "Marine_NSWCoastalLidarCoverage_20190827");
const shpPath = path.join(inputDir, "NSW_CoastalLiDAR_Coverage_20190827.shp");
const dbfPath = path.join(inputDir, "NSW_CoastalLiDAR_Coverage_20190827.dbf");
const outPath = path.join(root, "public", "data", "nsw-lidar-coverage.geojson");
const catalogPath = path.join(root, "public", "data", "nsw-lidar-catalog.json");

const source = await shapefile.open(shpPath, dbfPath);
const features = [];
const fieldNames = new Set();
let geometryType = null;

const gda2020MgaZone56 =
  "+proj=utm +zone=56 +south +ellps=GRS80 +units=m +no_defs +type=crs";
const wgs84 = "EPSG:4326";
// Source outlines trace 5 m DEM cells, so they carry a vertex every few metres.
// Simplifying in projected metres keeps the shape while cutting the file by ~95%.
const SIMPLIFY_TOLERANCE_METERS = Number(process.env.LIDAR_SIMPLIFY_METERS ?? 5);
const COORDINATE_DECIMALS = 6;
const GEOJSON_PROPERTIES = ["NS_ID", "LOCATION", "PRIMCOMP", "ZONE", "CAPT_END"];

while (true) {
  const { done, value } = await source.read();
  if (done) break;

  if (!geometryType && value.geometry) {
    geometryType = value.geometry.type;
  }

  Object.keys(value.properties ?? {}).forEach((key) => fieldNames.add(key));
  features.push(transformFeatureToWgs84(value));
}

const collection = {
  type: "FeatureCollection",
  name: "NSW Coastal LiDAR Coverage 2019-08-27",
  source: "Marine_NSWCoastalLidarCoverage_20190827",
  features: features.map(slimFeature)
};

await fs.writeFile(outPath, `${JSON.stringify(collection)}\n`, "utf8");

const catalog = features.map((feature) => {
  const props = feature.properties ?? {};
  return {
    id: props.NS_ID,
    location: props.LOCATION,
    project: props.PRIMCOMP,
    tile: props.OBJECT_5m,
    captured: formatCaptureDate(props.CAPT_END),
    metadataUrl: props.MDATA_URL,
    aodn: props.AODN,
    zone: props.ZONE,
    tileSize: props.TILE_SIZE
  };
});

await fs.writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");

console.log(
  JSON.stringify(
    {
      output: outPath,
      catalog: catalogPath,
      featureCount: features.length,
      simplifyToleranceMeters: SIMPLIFY_TOLERANCE_METERS,
      vertexCount: countVertices(collection.features),
      geometryType,
      projection: "GDA2020 MGA Zone 56 -> WGS84",
      fields: Array.from(fieldNames),
      sampleProperties: features[0]?.properties ?? null
    },
    null,
    2
  )
);

function formatCaptureDate(value) {
  const capture = String(value ?? "");
  return capture.length === 8
    ? `${capture.slice(0, 4)}-${capture.slice(4, 6)}-${capture.slice(6)}`
    : null;
}

function transformFeatureToWgs84(feature) {
  if (!feature.geometry) return feature;

  return {
    ...feature,
    geometry: transformGeometry(feature.geometry)
  };
}

function transformGeometry(geometry) {
  return {
    ...geometry,
    coordinates: transformCoordinates(geometry.coordinates)
  };
}

function transformCoordinates(coordinates) {
  if (!Array.isArray(coordinates)) return coordinates;

  if (isRing(coordinates)) {
    return simplifyRing(coordinates, SIMPLIFY_TOLERANCE_METERS).map(transformCoordinates);
  }

  if (typeof coordinates[0] === "number" && typeof coordinates[1] === "number") {
    const [lng, lat] = proj4(gda2020MgaZone56, wgs84, coordinates);
    return [roundCoord(lng), roundCoord(lat)];
  }

  return coordinates.map(transformCoordinates);
}

function roundCoord(value) {
  return Number(value.toFixed(COORDINATE_DECIMALS));
}

function slimFeature(feature) {
  const properties = {};
  for (const key of GEOJSON_PROPERTIES) {
    if (feature.properties?.[key] !== undefined) properties[key] = feature.properties[key];
  }
  return { ...feature, properties };
}

function isRing(coordinates) {
  return Array.isArray(coordinates[0]) && typeof coordinates[0][0] === "number";
}

function countVertices(items) {
  let count = 0;
  const walk = (value) => {
    if (!Array.isArray(value)) return;
    if (typeof value[0] === "number") {
      count += 1;
      return;
    }
    value.forEach(walk);
  };
  items.forEach((feature) => walk(feature.geometry?.coordinates));
  return count;
}

// Iterative Douglas-Peucker on a closed ring in projected (metre) coordinates.
function simplifyRing(ring, tolerance) {
  if (!(tolerance > 0) || ring.length <= 4) return ring;

  const last = ring.length - 1;
  const keep = new Uint8Array(ring.length);
  keep[0] = 1;
  keep[last] = 1;

  // Split the closed ring at the vertex farthest from the start so both halves are open paths.
  let split = 1;
  let splitDistance = -1;
  for (let i = 1; i < last; i += 1) {
    const distance = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
    if (distance > splitDistance) {
      splitDistance = distance;
      split = i;
    }
  }
  keep[split] = 1;

  const stack = [[0, split], [split, last]];
  const toleranceSquared = tolerance * tolerance;
  while (stack.length) {
    const [start, end] = stack.pop();
    let index = -1;
    let maxDistance = toleranceSquared;
    for (let i = start + 1; i < end; i += 1) {
      const distance = segmentDistanceSquared(ring[i], ring[start], ring[end]);
      if (distance > maxDistance) {
        maxDistance = distance;
        index = i;
      }
    }
    if (index !== -1) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }

  const simplified = ring.filter((_, i) => keep[i]);
  return simplified.length >= 4 ? simplified : ring;
}

function segmentDistanceSquared(point, start, end) {
  let x = start[0];
  let y = start[1];
  const dx = end[0] - x;
  const dy = end[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = end[0];
      y = end[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  return (point[0] - x) ** 2 + (point[1] - y) ** 2;
}
