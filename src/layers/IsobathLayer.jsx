import { useEffect, useMemo, useRef, useState,useCallback } from "react";
import { GeoJSON, Marker, Pane, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { useDarkTheme } from "../hooks/useDarkTheme.js";
import {fetchIsobaths, getContourValue, getFeatureLabelCoordinate, getIsobathColor, getIsobathWeight} from "../constants/isobaths.js";

const MIN_ISOBATH_ZOOM = 11;
const MIN_LABEL_ZOOM = 14;
// Each label is a DOM marker; cap them so dense areas stay smooth.
const MAX_LABELS = 120;

export default function IsobathLayer({ enabled, opacity }) {
  const map = useMap();
  const dark = useDarkTheme();
  const [features, setFeatures] = useState(null);
  const [zoom, setZoom] = useState(() => map.getZoom());

  const geoJsonRef = useRef(null);
  const queryKeyRef = useRef("");
  const abortRef = useRef(null);
  const timeoutRef = useRef(null);

  const cancelPendingRequest = useCallback(() => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    abortRef.current?.abort();
    abortRef.current = null;
    // A cancelled request never delivered data, so forget its key; otherwise the
    // next load for the same view is skipped as a duplicate and nothing renders.
    queryKeyRef.current = "";
  }, []);

  const loadVisibleIsobaths = useCallback(() => {
    if (!enabled || map.getZoom() < MIN_ISOBATH_ZOOM) {
      cancelPendingRequest();
      setFeatures(null);
      queryKeyRef.current = "";
      return;
    }
    const bounds = map.getBounds();
    const queryKey = [
      map.getZoom(),
      bounds.getWest().toFixed(3),
      bounds.getSouth().toFixed(3),
      bounds.getEast().toFixed(3),
      bounds.getNorth().toFixed(3)
    ].join("|");

    if (queryKeyRef.current === queryKey) return;

    cancelPendingRequest();
    queryKeyRef.current = queryKey;
    const controller = new AbortController();
    abortRef.current = controller;
    timeoutRef.current = window.setTimeout(async () => {
      try {
        const data = await fetchIsobaths(bounds, controller.signal);
        if (controller.signal.aborted) return;
        setFeatures(data);
      } catch (error) {
        if (error.name !== "AbortError") setFeatures(null);
      }
    }, 250);
  },[enabled,map,cancelPendingRequest]);

  useMapEvents({
    moveend: loadVisibleIsobaths,
    zoomend() {
      setZoom(map.getZoom());
      loadVisibleIsobaths();
    }
  });

  useEffect(() => {
    if (!enabled) {
      cancelPendingRequest();
      setFeatures(null);
      queryKeyRef.current = "";
      return;
    }

    loadVisibleIsobaths();
    return cancelPendingRequest;
  }, [enabled, loadVisibleIsobaths,cancelPendingRequest]);


  useEffect(() => {
    if (geoJsonRef.current) {
      geoJsonRef.current.setStyle((feature) => {
        const contour = getContourValue(feature);
        return {
          color: getIsobathColor(contour, dark),
          weight: getIsobathWeight(contour),
          opacity,
          lineCap: "round",
          lineJoin: "round"
        };
      });
    }
  }, [opacity, dark]);


  const labels = useMemo(() => {
    if (!features?.features) return [];

    return features.features
        .map((feature, index) => {
          const contour = getContourValue(feature);
          const coordinate = getFeatureLabelCoordinate(feature);
          if (!coordinate) return null;

          return {
            id: `${index}-${contour}-${coordinate.join(",")}`,
            contour,
            coordinate,
            icon: L.divIcon({
              className: "isobath-label-icon",
              html: `<span style="color:${getIsobathColor(contour, dark)}">${Math.round(contour)}</span>`,
              iconSize: [34, 18],
              iconAnchor: [17, 9]
            })
          };
        }).filter(Boolean).slice(0, MAX_LABELS);
  }, [features, dark]);

  if (!enabled || !features) return null;

  return (
    <Pane name="isobath-vector-overlay" style={{ zIndex: 438 }}>
      <GeoJSON ref={geoJsonRef} key={queryKeyRef.current} data={features} interactive={false} style={(feature) => {
          const contour = getContourValue(feature);
          return {
            color: getIsobathColor(contour, dark),
            weight: getIsobathWeight(contour),
            opacity,
            lineCap: "round",
            lineJoin: "round"
          };
        }}/>
      {zoom >= MIN_LABEL_ZOOM && labels.map((label) => (
        <Marker
          key={label.id}
          position={label.coordinate}
          interactive={false}
          icon={label.icon}/>
      ))}
    </Pane>
  );
}
