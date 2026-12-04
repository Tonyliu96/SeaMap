import { useCallback, useEffect, useRef, useState } from "react";
import { fetchTideInfo } from "../services/tides.js";
import { fetchNearbyMarineLocations } from "../services/marineForecast.js";
import { protectedAreaKind, queryProtectedAreas, sourceForPoint } from "../services/protectedAreas.js";

// Rough bounds of Australian waters; outside this we skip marine lookups.
const AU_BOUNDS = { minLat: -45, maxLat: -9, minLng: 111, maxLng: 155 };
const REFRESH_DISTANCE_M = 300;
const REFRESH_AGE_MS = 10 * 60 * 1000;

function distanceMeters(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

function insideAustralia({ lat, lng }) {
  return lat >= AU_BOUNDS.minLat && lat <= AU_BOUNDS.maxLat && lng >= AU_BOUNDS.minLng && lng <= AU_BOUNDS.maxLng;
}

// Opt-in geolocation: nothing is requested until locate() is called. The fix is
// kept in memory only (never stored or sent anywhere except the marine data
// lookups, which use the coordinate like any map click does).
export default function useUserLocation() {
  const [state, setState] = useState({
    status: "idle", // idle | locating | ready | error
    error: null, // denied | unavailable | timeout | unsupported | outside
    position: null, // { lat, lng, accuracy }
    focusKey: 0,
    infoStatus: "idle", // idle | loading | ready | error
    info: null,
    nearest: null,
    nearestStatus: "idle", // idle | loading | ready | none | error
    areas: null // protected areas under the user, or null when unknown
  });
  const watchRef = useRef(null);
  const lastLookupRef = useRef(null);
  const firstFixRef = useRef(true);
  const abortRef = useRef(null);

  const clearWatch = useCallback(() => {
    if (watchRef.current != null) navigator.geolocation?.clearWatch(watchRef.current);
    watchRef.current = null;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const lookup = useCallback(async (coordinate) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    lastLookupRef.current = { ...coordinate, at: Date.now() };
    setState((prev) => ({ ...prev, infoStatus: "loading", nearestStatus: "loading" }));

    const [infoResult, nearbyResult, areasResult] = await Promise.allSettled([
      fetchTideInfo(coordinate),
      fetchNearbyMarineLocations({ lat: coordinate.lat, lon: coordinate.lng, radiusKm: 150, signal: controller.signal }),
      queryProtectedAreas({ lat: coordinate.lat, lng: coordinate.lng, source: sourceForPoint(coordinate), signal: controller.signal })
    ]);
    if (controller.signal.aborted) return;

    setState((prev) => ({
      ...prev,
      infoStatus: infoResult.status === "fulfilled" ? "ready" : "error",
      info: infoResult.status === "fulfilled" ? infoResult.value : null,
      nearestStatus: nearbyResult.status === "rejected" ? "error"
        : nearbyResult.value.length ? "ready" : "none",
      nearest: nearbyResult.status === "fulfilled" ? nearbyResult.value[0] ?? null : null,
      areas: areasResult.status === "fulfilled"
        ? areasResult.value.map((area) => ({ name: area.NAME, kind: protectedAreaKind(area) }))
        : null
    }));
  }, []);

  const handlePosition = useCallback((geo) => {
    const position = { lat: geo.coords.latitude, lng: geo.coords.longitude, accuracy: geo.coords.accuracy };

    if (!insideAustralia(position)) {
      clearWatch();
      setState((prev) => ({ ...prev, status: "error", error: "outside", position: null, info: null, nearest: null, areas: null }));
      return;
    }

    const isFirst = firstFixRef.current;
    firstFixRef.current = false;
    setState((prev) => ({
      ...prev,
      status: "ready",
      error: null,
      position,
      focusKey: isFirst ? prev.focusKey + 1 : prev.focusKey
    }));

    const last = lastLookupRef.current;
    if (!last || distanceMeters(last, position) > REFRESH_DISTANCE_M || Date.now() - last.at > REFRESH_AGE_MS) {
      lookup({ lat: position.lat, lng: position.lng });
    }
  }, [clearWatch, lookup]);

  const handleError = useCallback((error) => {
    clearWatch();
    const code = error?.code === 1 ? "denied" : error?.code === 3 ? "timeout" : "unavailable";
    setState((prev) => ({ ...prev, status: "error", error: code }));
  }, [clearWatch]);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState((prev) => ({ ...prev, status: "error", error: "unsupported" }));
      return;
    }
    clearWatch();
    firstFixRef.current = true;
    lastLookupRef.current = null;
    setState((prev) => ({ ...prev, status: "locating", error: null }));
    watchRef.current = navigator.geolocation.watchPosition(handlePosition, handleError, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 15000
    });
  }, [clearWatch, handleError, handlePosition]);

  const stop = useCallback(() => {
    clearWatch();
    lastLookupRef.current = null;
    setState((prev) => ({
      ...prev, status: "idle", error: null, position: null, info: null, nearest: null,
      infoStatus: "idle", nearestStatus: "idle", areas: null
    }));
  }, [clearWatch]);

  // Move the map back to the user without restarting tracking.
  const refocus = useCallback(() => {
    setState((prev) => (prev.position ? { ...prev, focusKey: prev.focusKey + 1 } : prev));
  }, []);

  useEffect(() => clearWatch, [clearWatch]);

  return { ...state, locate, stop, refocus };
}
