import { memo, useEffect, useRef, useState } from "react";
import {GeoJSON, MapContainer, Pane, TileLayer, ZoomControl, useMap, useMapEvents} from "react-leaflet";
import L from "leaflet";
import AhoDepthLayer from "../layers/AhoDepthLayer.jsx";
import BathymetryDemLayer from "../layers/BathymetryDemLayer.jsx";
import IsobathLayer from "../layers/IsobathLayer.jsx";
import MarineProtectedAreasLayer from "../layers/MarineProtectedAreasLayer.jsx";
import MhlWaveBuoyLayer from "../layers/MhlWaveBuoyLayer.jsx";
import MarineForecastStationsLayer from "../layers/MarineForecastStationsLayer.jsx";
import { loadNswLidarCoverage } from "../services/nswLidar.js";
import { publishMapTelemetry } from "../state/mapTelemetry.js";

const baseLayers = {
  streets: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    maxNativeZoom: 19,
    subdomains: "abc",
    attribution:
      "&copy; OpenStreetMap contributors"
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    maxNativeZoom: 18,
    attribution:
      "Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community"
  }
};

function MarineMap({
  baseMap,
  lidarEnabled,
  bathymetryEnabled,
  showBathymetryDem,
  showIsobaths,
  showAhoDepths,
  bathymetryOpacity,
  marineProtectedEnabled,
  marineProtectedOpacity,
  selectedRegion,
  selectedMhlBuoy,
  setSelectedMhlBuoy,
  selectedTideInfo,
  onTidePointQuery,
  marineForecastEnabled,
  marineForecastLocations,
  selectedMarineLocation,
  onSelectMarineLocation,
  onMarineMapPoint,
  mpaActivePoint,
  mpaRetryToken,
  onMpaIdentify,
  userPosition,
  userFocusKey,
  t
}) {
  const [lidarCoverage, setLidarCoverage] = useState(null);
  const [lidarStatus, setLidarStatus] = useState("idle");

  useEffect(() => {
    if (!lidarEnabled || selectedRegion !== "NSW" || lidarCoverage) return undefined;

    const controller = new AbortController();
    let mounted = true;
    setLidarStatus("loading");

    loadNswLidarCoverage({ signal: controller.signal })
      .then((data) => {
        if (!mounted) return;
        setLidarCoverage(data);
        setLidarStatus("ready");
      })
      .catch((error) => {
        if (!mounted) return;
        if (error?.name === "AbortError") return;
        setLidarStatus("error");
      });

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [lidarEnabled, selectedRegion, lidarCoverage]);

  useEffect(() => {
    publishMapTelemetry({
      lidarEnabled: lidarEnabled && selectedRegion === "NSW",
      lidarStatus,
      lidarPolygons: lidarCoverage?.features?.length ?? 0
    });
  }, [lidarEnabled, selectedRegion, lidarStatus, lidarCoverage]);

  const activeBase = baseLayers[baseMap] ?? baseLayers.streets;

  return (
    <MapContainer
      center={[-33.86, 151.25]}
      zoom={12}
      minZoom={7}
      maxZoom={28}
      scrollWheelZoom
      doubleClickZoom
      touchZoom
      zoomControl={false}
      className="absolute inset-0 z-0 h-full w-full">
      <ZoomControl position="topright" />
      <CollapsibleAttribution />

      <TileLayer
        key={baseMap}
        className={baseMap === "streets" ? "soft-base-tile" : ""}
        url={activeBase.url}
        attribution={activeBase.attribution}
        maxNativeZoom={activeBase.maxNativeZoom}
        subdomains={activeBase.subdomains ?? "abc"}
        keepBuffer={4}
        updateWhenZooming={false}
        maxZoom={28}/>

      <BathymetryDemLayer
        enabled={bathymetryEnabled && showBathymetryDem}
        opacity={bathymetryOpacity}
        selectedState={selectedRegion}/>

      <IsobathLayer
        enabled={bathymetryEnabled && showIsobaths && selectedRegion === "NSW"}
        opacity={bathymetryOpacity}/>

      <AhoDepthLayer
        enabled={bathymetryEnabled && showAhoDepths}
        opacity={bathymetryOpacity}
        selectedState={selectedRegion}/>

      <MarineProtectedAreasLayer
        enabled={marineProtectedEnabled}
        selectedState={selectedRegion}
        opacity={marineProtectedOpacity}
        activePoint={mpaActivePoint}
        retryToken={mpaRetryToken}
        onIdentify={onMpaIdentify}/>

      <UserLocationLayer position={userPosition} focusKey={userFocusKey}/>

      <MhlWaveBuoyLayer
        enabled={selectedRegion === "NSW"}
        selectedBuoy={selectedMhlBuoy}
        onSelectBuoy={setSelectedMhlBuoy}
        t={t}/>

      <MarineForecastStationsLayer
        enabled={marineForecastEnabled}
        locations={marineForecastLocations}
        selectedLocation={selectedMarineLocation}
        onSelectLocation={onSelectMarineLocation}
        onMapPoint={onMarineMapPoint}
        t={t}/>

      <Pane name="nsw-lidar-coverage" style={{ zIndex: 440 }}>
        {lidarEnabled && lidarCoverage && (
          <>
            <GeoJSON
              key="nsw-lidar-coverage"
              data={lidarCoverage}
              style={lidarStyle}
              interactive={false}/>
          </>
        )}
      </Pane>

      <MapTideQuery onTidePointQuery={onTidePointQuery} />
      <SelectedTidePin coordinate={selectedTideInfo?.coordinate}/>

      <MapTelemetry/>
      <MapResizeWatcher/>
      <KeepSelectionInView target={selectedMhlBuoy
        ? [selectedMhlBuoy.latitude, selectedMhlBuoy.longitude]
        : selectedMarineLocation && marineForecastEnabled
          ? [selectedMarineLocation.latitude, selectedMarineLocation.longitude]
          : null}/>
    </MapContainer>
  );
}

// Blue dot + accuracy ring for the opt-in "show my location" fix. The map only
// flies to the user on a new focusKey, so live updates never fight a pan.
function UserLocationLayer({ position, focusKey }) {
  const map = useMap();
  const lat = position?.lat;
  const lng = position?.lng;
  const accuracy = position?.accuracy;
  const layersRef = useRef(null);

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      if (layersRef.current) layersRef.current.forEach((layer) => map.removeLayer(layer));
      layersRef.current = null;
      return;
    }
    if (!layersRef.current) {
      layersRef.current = [
        L.circle([lat, lng], { radius: accuracy ?? 0, interactive: false, className: "user-location-accuracy" }).addTo(map),
        L.circleMarker([lat, lng], { radius: 8, interactive: false, className: "user-location-dot" }).addTo(map)
      ];
    } else {
      layersRef.current[0].setLatLng([lat, lng]).setRadius(accuracy ?? 0);
      layersRef.current[1].setLatLng([lat, lng]);
    }
  }, [map, lat, lng, accuracy]);

  useEffect(() => () => {
    layersRef.current?.forEach((layer) => map.removeLayer(layer));
    layersRef.current = null;
  }, [map]);

  useEffect(() => {
    if (!focusKey || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    map.flyTo([lat, lng], Math.max(map.getZoom(), 12), { duration: 0.8 });
    // Only a new focusKey recentres; position updates alone must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  return null;
}

function CollapsibleAttribution() {
  const map = useMap();

  useEffect(() => {
    const attribution = map.attributionControl?._container;
    if (!attribution) return undefined;

    const setExpanded = (expanded) => {
      attribution.classList.toggle("is-expanded", expanded);
      attribution.classList.toggle("is-collapsed", !expanded);
      attribution.setAttribute("aria-expanded", String(expanded));
    };

    attribution.classList.add("marine-attribution", "is-collapsed");
    attribution.setAttribute("role", "button");
    attribution.setAttribute("tabindex", "0");
    attribution.setAttribute("aria-label", "Map attribution");
    attribution.setAttribute("aria-expanded", "false");

    const onClick = (event) => {
      event.stopPropagation();
      setExpanded(!attribution.classList.contains("is-expanded"));
    };
    const onKeyDown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setExpanded(!attribution.classList.contains("is-expanded"));
      }
      if (event.key === "Escape") {
        setExpanded(false);
      }
    };

    attribution.addEventListener("click", onClick);
    attribution.addEventListener("keydown", onKeyDown);

    return () => {
      attribution.removeEventListener("click", onClick);
      attribution.removeEventListener("keydown", onKeyDown);
      attribution.classList.remove("marine-attribution", "is-collapsed", "is-expanded");
      attribution.removeAttribute("role");
      attribution.removeAttribute("tabindex");
      attribution.removeAttribute("aria-label");
      attribution.removeAttribute("aria-expanded");
    };
  }, [map]);

  return null;
}

function MapTideQuery({ onTidePointQuery }) {
  useMapEvents({
    contextmenu(event) {
      onTidePointQuery?.({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
        sourceKey: "map.selectedLocation"
      });
    }
  });

  return null;
}

// Marks the spot the tide card is about; the card itself lives in App.
function SelectedTidePin({ coordinate }) {
  const map = useMap();
  const pinRef = useRef(null);
  const lat = coordinate?.lat;
  const lng = coordinate?.lng;

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      if (pinRef.current) map.removeLayer(pinRef.current);
      pinRef.current = null;
      return;
    }
    if (!pinRef.current) {
      pinRef.current = L.circleMarker([lat, lng], { radius: 7, interactive: false, className: "tide-pin" }).addTo(map);
    } else {
      pinRef.current.setLatLng([lat, lng]);
    }
  }, [map, lat, lng]);

  useEffect(() => () => {
    if (pinRef.current) map.removeLayer(pinRef.current);
    pinRef.current = null;
  }, [map]);

  return null;
}

function lidarStyle(feature) {
  const zone = Number(feature?.properties?.ZONE ?? 0);
  const evenZone = zone % 2 === 0;

  return {
    color: evenZone ? "#22d3ee" : "#38bdf8",
    weight: 1.4,
    opacity: 0.82,
    fillColor: evenZone ? "#0891b2" : "#0284c7",
    fillOpacity: 0.08
  };
}

// Publishes cursor position and zoom to the status-bar store, throttled to one
// update per animation frame. Nothing here renders, so mouse movement never
// re-renders the map or its layers.
function MapTelemetry() {
  const frameRef = useRef(0);
  const pendingRef = useRef(null);

  const schedule = (next) => {
    pendingRef.current = next;
    if (frameRef.current) return;
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0;
      publishMapTelemetry(pendingRef.current);
    });
  };

  const map = useMapEvents({
    mousemove(event) {
      schedule({ lat: event.latlng.lat, lng: event.latlng.lng, zoom: map.getZoom() });
    },
    moveend() {
      const center = map.getCenter();
      schedule({ lat: center.lat, lng: center.lng, zoom: map.getZoom() });
    }
  });

  useEffect(() => () => window.cancelAnimationFrame(frameRef.current), []);
  return null;
}

// The map column changes width when the data panel docks or the window resizes;
// Leaflet must be told, or tiles stay sized for the old container.
function MapResizeWatcher() {
  const map = useMap();

  useEffect(() => {
    let frame = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    });
    observer.observe(map.getContainer());
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [map]);

  return null;
}

// Opening a data panel narrows the map (desktop) or covers its lower part (sheet),
// which can hide the buoy / station that was just picked. Once the layout has
// settled, pan just enough to bring it back into the visible area.
function KeepSelectionInView({ target }) {
  const map = useMap();
  const lat = target?.[0];
  const lng = target?.[1];

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
    const timer = window.setTimeout(() => {
      map.invalidateSize({ pan: false });
      const size = map.getSize();
      // Leave room for a bottom sheet on narrow layouts.
      const bottomPadding = window.matchMedia("(min-width: 1024px)").matches ? 60 : Math.round(size.y * 0.55);
      map.panInside([lat, lng], { paddingTopLeft: [90, 70], paddingBottomRight: [90, bottomPadding] });
    }, 260);
    return () => window.clearTimeout(timer);
  }, [map, lat, lng]);

  return null;
}

// Memoised so panel, card and locate-state changes in App don't re-render every map layer.
export default memo(MarineMap);
