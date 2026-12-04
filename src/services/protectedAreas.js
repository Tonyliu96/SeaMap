import nswAquaticReserves from "../data/Nsw_aquatic_reserves.json";

export const CAPAD_SERVICE =
  "https://gis.environment.gov.au/gispubmap/rest/services/ogc_services/CAPAD/MapServer";
export const CAPAD_MARINE_LAYER_ID = 1;
export const CAPAD_MARINE_QUERY_URL = `${CAPAD_SERVICE}/${CAPAD_MARINE_LAYER_ID}/query`;
export const MARINE_PARK_RULES_URL =
  "https://www.dpird.nsw.gov.au/fishing/marine-protected-areas/marine-parks/solitary-islands-marine-park/park-management/zones,-regulations-and-permits";

// NSW Fisheries publishes the real zone names (Sanctuary, Habitat Protection...);
// CAPAD only carries an IUCN category, so it stays as the fallback for other states.
// Requested through our own /nsw-mpa relay (see vite.config.js and vercel.json).
export const NSW_MPA_LAYER_URL = "/nsw-mpa/arcgis/rest/services/PUBLIC/Marine_Protected_Areas/MapServer/0";
export const NSW_MPA_ATTRIBUTION = "Marine protected areas: Fisheries NSW (CC BY 4.0)";
const MARINE_PARKS_OVERVIEW_URL = "https://www.dpi.nsw.gov.au/fishing/marine-protected-areas/marine-parks";
const PARK_RULES_SLUGS = { "cape byron": "cape-byron-marine-park", batemans: "batemans-marine-park", "solitary islands": "solitary-islands-marine-park" };

const NSW_BOX = { minLat: -37.7, maxLat: -28, minLng: 141, maxLng: 159.6 };
export const sourceForPoint = ({ lat, lng }) =>
  lat >= NSW_BOX.minLat && lat <= NSW_BOX.maxLat && lng >= NSW_BOX.minLng && lng <= NSW_BOX.maxLng ? "nsw" : "capad";

const OUT_FIELDS = "NAME,TYPE,IUCN,NRS_MPA,ZONE_TYPE,MGT_PLAN,AUTHORITY,COMMENTS,EPBC";

export const stateWhere = (state) => `STATE = '${String(state).replaceAll("'", "''")}'`;

// Returns every protected area under the point (zones can overlap), without
// duplicates. Throws on network / service errors so the UI can offer a retry.
export async function queryProtectedAreas({ lat, lng, state, source, signal }) {
  const useNsw = (source ?? (state === "NSW" ? "nsw" : "capad")) === "nsw";
  const params = new URLSearchParams({
    f: "json",
    where: !useNsw && state ? stateWhere(state) : "1=1",
    geometry: JSON.stringify({ x: lng, y: lat, spatialReference: { wkid: 4326 } }),
    geometryType: "esriGeometryPoint",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    returnGeometry: "false",
    outFields: OUT_FIELDS
  });

  const queryUrl = useNsw ? `${NSW_MPA_LAYER_URL}/query` : CAPAD_MARINE_QUERY_URL;
  const response = await fetch(`${queryUrl}?${params}`, { signal });
  if (!response.ok) throw new Error(`CAPAD query failed (${response.status})`);
  const data = await response.json();
  if (data.error) throw new Error(data.error.message ?? "CAPAD query failed");

  const seen = new Set();
  return (data.features ?? [])
    .map((feature) => feature.attributes)
    .filter((attributes) => {
      if (!attributes) return false;
      const key = `${attributes.NAME}|${attributes.TYPE}|${attributes.COMMENTS ?? attributes.ZONE_TYPE}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// Colour = protection level (IUCN category), line style = kind of area, so the
// map never relies on colour alone. Palette: coral / amber / primary / steel.
export const MPA_LEVELS = {
  strict: { fill: [232, 146, 124, 95], outline: [200, 100, 76, 230] }, // IUCN Ia / II
  limited: { fill: [240, 201, 135, 100], outline: [196, 150, 60, 230] }, // IUCN III / IV
  managed: { fill: [6, 141, 157, 70], outline: [6, 141, 157, 215] }, // IUCN V / VI
  unknown: { fill: [109, 157, 197, 70], outline: [109, 157, 197, 215] }
};
const LINE_STYLE = { park: "esriSLSSolid", reserve: "esriSLSDash", other: "esriSLSDot" };
const TYPE_BY_KIND = { park: "Marine Park", reserve: "Aquatic Reserve" };
const IUCN_LEVEL = { Ia: "strict", Ib: "strict", II: "strict", III: "limited", IV: "limited", V: "managed", VI: "managed" };

// Zone category: real zone names where the data has them (NSW), IUCN level otherwise.
export function zoneCategory(attributes) {
  const zone = `${attributes.ZONE_TYPE ?? ""}`.toLowerCase();
  if (zone.includes("sanctuary")) return "sanctuary";
  if (zone.includes("habitat protection")) return "habitat";
  if (zone.includes("general use")) return "general";
  if (zone.includes("special purpose")) return "special";
  if (isAquaticReserve(attributes)) return "reserve";
  const level = protectedAreaLevel(attributes);
  return level === "unknown" ? "unknown" : level;
}

export const hasAmnesty = (attributes) => /amnesty/i.test(attributes.COMMENTS ?? "");

// Which palette colour a zone gets. An amnesty Sanctuary Zone allowed limited
// recreational fishing at 30 June 2024, so it is shown as "limited", not strict.
export function zoneColorKey(attributes) {
  const category = zoneCategory(attributes);
  if (category === "sanctuary") return hasAmnesty(attributes) ? "amber" : "coral";
  if (category === "strict") return "coral";
  if (category === "habitat" || category === "reserve" || category === "limited") return "amber";
  if (category === "general" || category === "managed") return "primary";
  return "steel";
}

const ZONE_STYLE = {
  coral: { color: "#C8644C", fillColor: "#E8927C" },
  amber: { color: "#C4963C", fillColor: "#F0C987" },
  primary: { color: "#068D9D", fillColor: "#068D9D" },
  steel: { color: "#6D9DC5", fillColor: "#6D9DC5" }
};

// Leaflet path style for the NSW zone layer: colour = zone, dashed = aquatic reserve.
export function zonePathStyle(feature) {
  const attributes = feature?.properties ?? {};
  const palette = ZONE_STYLE[zoneColorKey(attributes)];
  return {
    color: palette.color,
    weight: 1.5,
    opacity: 0.9,
    fillColor: palette.fillColor,
    fillOpacity: 0.38,
    dashArray: isAquaticReserve(attributes) ? "6 4" : null
  };
}

export function parkRulesUrl(attributes) {
  const name = `${attributes.NAME ?? ""} ${attributes.COMMENTS ?? ""}`.toLowerCase();
  const key = Object.keys(PARK_RULES_SLUGS).find((park) => name.includes(park));
  return key
    ? `https://www.dpi.nsw.gov.au/fishing/marine-protected-areas/marine-parks/${PARK_RULES_SLUGS[key]}/park-management/zones,-regulations-and-permits`
    : MARINE_PARKS_OVERVIEW_URL;
}

export function protectedAreaLevel(attributes) {
  return IUCN_LEVEL[String(attributes.IUCN ?? "").trim()] ?? "unknown";
}

export function protectedAreaDynamicLayers(where) {
  const symbol = (level, kind) => ({
    type: "esriSFS",
    style: "esriSFSSolid",
    color: MPA_LEVELS[level].fill,
    outline: { type: "esriSLS", style: LINE_STYLE[kind], color: MPA_LEVELS[level].outline, width: 1.5 }
  });

  // One entry per TYPE + IUCN pair; anything else (other states) falls back to
  // the neutral "unknown" symbol.
  const uniqueValueInfos = Object.entries(TYPE_BY_KIND).flatMap(([kind, type]) =>
    Object.entries(IUCN_LEVEL).map(([iucn, level]) => ({
      value: `${type}, ${iucn}`,
      label: `${type} (IUCN ${iucn})`,
      symbol: symbol(level, kind)
    })));

  return [{
    id: CAPAD_MARINE_LAYER_ID,
    source: { type: "mapLayer", mapLayerId: CAPAD_MARINE_LAYER_ID },
    definitionExpression: where,
    drawingInfo: {
      renderer: {
        type: "uniqueValue",
        field1: "TYPE",
        field2: "IUCN",
        fieldDelimiter: ", ",
        defaultSymbol: symbol("unknown", "other"),
        uniqueValueInfos
      }
    }
  }];
}

export function isMarinePark(attributes) {
  return `${attributes.TYPE ?? ""} ${attributes.NRS_MPA ?? ""}`.toLowerCase().includes("marine park");
}

export function isAquaticReserve(attributes) {
  return `${attributes.TYPE ?? ""} ${attributes.ZONE_TYPE ?? ""} ${attributes.COMMENTS ?? ""}`
    .toLowerCase()
    .includes("aquatic reserve");
}

export function protectedAreaKind(attributes) {
  if (isMarinePark(attributes)) return "park";
  if (isAquaticReserve(attributes)) return "reserve";
  return "other";
}

// Fishing summary for one area: { status, text, url, note }. Status drives the
// icon + label in the card; the text is guidance, never legal wording.
export function describeFishing(attributes, t) {
  const category = zoneCategory(attributes);
  const reserve = isAquaticReserve(attributes) ? findAquaticReserve(attributes) : null;
  const reserveText = simplifyWhatCanIDo(reserve);
  const note = hasAmnesty(attributes) ? t("mpa.amnesty") : null;
  const url = isMarinePark(attributes) ? parkRulesUrl(attributes) : reserve?.sourceUrl ?? null;

  switch (category) {
    case "sanctuary":
      return { status: note ? "limited" : "restricted", text: reserveText || t("fishing.sanctuary"), url, note };
    case "habitat":
      return { status: "limited", text: t("fishing.habitat"), url, note };
    case "special":
      return { status: "rules", text: t("fishing.special"), url, note };
    case "general":
      return { status: "check", text: t("fishing.general"), url, note };
    case "reserve":
      return { status: "limited", text: reserveText || t("fishing.aquaticMissing"), url, note };
    default: {
      const key = fishingRestrictionKey(attributes);
      const status = { "fishing.sanctuary": "restricted", "fishing.habitat": "limited", "fishing.special": "rules", "fishing.aquatic": "rules" }[key] ?? "check";
      return { status, text: t(key), url, note };
    }
  }
}

// Parks and reserves share one status scale driven by the IUCN category.
function statusForLevel(attributes) {
  const level = protectedAreaLevel(attributes);
  return level === "strict" ? "restricted" : level === "limited" ? "limited" : "rules";
}

function findAquaticReserve(attributes) {
  const targets = [attributes.NAME, attributes.COMMENTS, attributes.ZONE_TYPE].map(normalizeName).filter(Boolean);
  const reserves = getAquaticReserves();
  if (!targets.length || !reserves.length) return null;

  return reserves.find((reserve) => {
    const names = [reserve.name, reserve.capadNameHint, reserve.title, reserve.reserveName, reserve.aquaticReserve, reserve.NAME, reserve.Title]
      .filter(Boolean)
      .map(normalizeName);
    return names.some((name) => targets.some((target) => name && target && (name.includes(target) || target.includes(name))));
  });
}

function getAquaticReserves() {
  if (Array.isArray(nswAquaticReserves)) return nswAquaticReserves;
  if (Array.isArray(nswAquaticReserves?.aquaticReserves)) return nswAquaticReserves.aquaticReserves;
  return [];
}

function simplifyWhatCanIDo(reserve) {
  if (!reserve) return "";
  const value = reserve.whatCanIDo ?? reserve.what_can_i_do ?? reserve.whatCanYouDo ?? reserve.WHAT_CAN_I_DO ?? reserve.WhatCanIDo;
  const text = (item) => (typeof item === "string" ? item : item?.text ?? item?.label);

  if (Array.isArray(value)) return value.map(text).filter(Boolean).slice(0, 4).join(" ");
  if (typeof value === "object" && value !== null) return Object.values(value).flat().map(text).filter(Boolean).slice(0, 4).join(" ");
  return typeof value === "string" ? value.trim() : "";
}

function normalizeName(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\baquatic reserve\b/g, "")
    .replace(/\bmarine park\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function fishingRestrictionKey(attributes) {
  const text = `${attributes.TYPE ?? ""} ${attributes.ZONE_TYPE ?? ""} ${attributes.COMMENTS ?? ""} ${attributes.IUCN ?? ""}`.toLowerCase();
  if (text.includes("sanctuary") || attributes.IUCN === "Ia" || attributes.IUCN === "II") return "fishing.sanctuary";
  if (text.includes("habitat protection")) return "fishing.habitat";
  if (text.includes("special purpose")) return "fishing.special";
  if (text.includes("aquatic reserve")) return "fishing.aquatic";
  if (text.includes("general use") || attributes.IUCN === "VI") return "fishing.general";
  return "fishing.unknown";
}
