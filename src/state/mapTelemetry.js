import { useSyncExternalStore } from "react";

// Tiny external store so the map can publish cursor / layer status at mouse-move
// rate while only the status bar re-renders (App and the map stay untouched).
let snapshot = {
  lat: -33.8688,
  lng: 151.2093,
  zoom: 12,
  lidarEnabled: false,
  lidarStatus: "idle",
  lidarPolygons: 0
};
const listeners = new Set();

export function publishMapTelemetry(patch) {
  let changed = false;
  for (const key of Object.keys(patch)) {
    if (snapshot[key] !== patch[key]) {
      changed = true;
      break;
    }
  }
  if (!changed) return;
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

export function useMapTelemetry() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
