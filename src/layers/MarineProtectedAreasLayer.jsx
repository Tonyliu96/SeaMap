import { useEffect, useRef } from "react";
import { dynamicMapLayer, featureLayer } from "esri-leaflet";
import L from "leaflet";
import { useMap } from "react-leaflet";
import {
  CAPAD_MARINE_LAYER_ID,
  CAPAD_SERVICE,
  NSW_MPA_ATTRIBUTION,
  NSW_MPA_LAYER_URL,
  protectedAreaDynamicLayers,
  queryProtectedAreas,
  stateWhere,
  zonePathStyle
} from "../services/protectedAreas.js";

// Draws the CAPAD marine layer and reports what is under each click through
// onIdentify; the popup itself is a React card (MpaInfoCard) owned by App.
export default function MarineProtectedAreasLayer({
  enabled,
  selectedState,
  opacity,
  activePoint,
  retryToken,
  onIdentify
}) {
  const map = useMap();
  const layerRef = useRef(null);
  const pinRef = useRef(null);
  const paneRef = useRef(null);
  const abortRef = useRef(null);
  const opacityRef = useRef(opacity);
  opacityRef.current = opacity;
  const identifyRef = useRef(onIdentify);
  const activeRef = useRef(activePoint);

  identifyRef.current = onIdentify;
  activeRef.current = activePoint;

  useEffect(() => {
    if (!enabled || !selectedState) return undefined;

    let layer;

    if (selectedState === "NSW") {
      // NSW publishes real zones, so draw them as vectors coloured by zone.
      const paneName = "seamap-mpa";
      const pane = map.getPane(paneName) ?? map.createPane(paneName);
      pane.style.zIndex = "420";
      pane.style.opacity = String(opacityRef.current);
      paneRef.current = pane;
      console.info("[MPA] NSW layer url:", NSW_MPA_LAYER_URL);
      layer = featureLayer({
        url: NSW_MPA_LAYER_URL,
        pane: paneName,
        style: zonePathStyle,
        // Canvas draws thousands of polygon vertices far faster than SVG while panning.
        renderer: L.canvas({ pane: paneName }),
        simplifyFactor: 0.35,
        precision: 5,
        attribution: NSW_MPA_ATTRIBUTION
      });
    } else {
      paneRef.current = null;
      const where = stateWhere(selectedState);
      layer = dynamicMapLayer({
        url: CAPAD_SERVICE,
        layers: [CAPAD_MARINE_LAYER_ID],
        layerDefs: { [CAPAD_MARINE_LAYER_ID]: where },
        dynamicLayers: protectedAreaDynamicLayers(where),
        format: "png32",
        transparent: true,
        opacity: opacityRef.current
      });
    }

    layer.addTo(map);
    layerRef.current = layer;
    if (typeof layer.bringToFront === "function") layer.bringToFront();

    return () => {
      map.removeLayer(layer);
      if (layerRef.current === layer) layerRef.current = null;
    };
    // Opacity is applied by the effect below, so a slider drag never rebuilds the layer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, map, selectedState]);

  useEffect(() => {
    if (paneRef.current) paneRef.current.style.opacity = String(opacity);
    if (typeof layerRef.current?.setOpacity === "function") layerRef.current.setOpacity(opacity);
  }, [opacity]);

  useEffect(() => {
    if (!enabled || !selectedState) return undefined;

    async function identify(latlng) {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      identifyRef.current?.({ status: "loading", latlng });

      try {
        const results = await queryProtectedAreas({
          lat: latlng.lat,
          lng: latlng.lng,
          state: selectedState,
          signal: controller.signal
        });
        if (controller.signal.aborted) return;
        // Clicking open water is normal, so an empty answer just closes the card.
        identifyRef.current?.(results.length ? { status: "ready", latlng, results } : null);
      } catch (error) {
        if (error?.name === "AbortError") return;
        console.warn("[MPA] identify failed:", error);
        identifyRef.current?.({ status: "error", latlng, message: String(error?.message ?? error) });
      }
    }

    const handleClick = (event) => identify({ lat: event.latlng.lat, lng: event.latlng.lng });
    map.on("click", handleClick);

    // Retry re-runs the query for the point that failed.
    if (retryToken > 0 && activeRef.current) identify(activeRef.current);

    return () => {
      map.off("click", handleClick);
      abortRef.current?.abort();
    };
  }, [enabled, map, selectedState, retryToken]);

  // Small pin that marks the point the card is talking about.
  useEffect(() => {
    if (!activePoint) {
      if (pinRef.current) map.removeLayer(pinRef.current);
      pinRef.current = null;
      return undefined;
    }
    if (!pinRef.current) {
      pinRef.current = L.circleMarker(activePoint, { radius: 7, interactive: false, className: "mpa-pin" }).addTo(map);
    } else {
      pinRef.current.setLatLng(activePoint);
    }
    return undefined;
  }, [activePoint, map]);

  useEffect(() => () => {
    if (pinRef.current) map.removeLayer(pinRef.current);
    pinRef.current = null;
  }, [map]);

  return null;
}
