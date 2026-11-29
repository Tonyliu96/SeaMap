import { CircleMarker, Pane, Popup, useMapEvents } from "react-leaflet";

export default function MarineForecastStationsLayer({
  enabled,
  locations,
  selectedLocation,
  onSelectLocation,
  onMapPoint,
  t
}) {
  useMapEvents({
    click(event) {
      if (enabled) onMapPoint?.(event.latlng);
    }
  });

  if (!enabled) return null;

  return (
    <Pane name="marine-forecast-stations" style={{ zIndex: 615 }}>
      {locations.map((location) => {
        const selected = selectedLocation?.id === location.id;
        return (
          <CircleMarker
            // Leaflet only applies className on creation, so remount on selection.
            key={`${location.id}-${selected ? "on" : "off"}`}
            center={[location.latitude, location.longitude]}
            radius={selected ? 9 : 7}
            className={`forecast-station${selected ? " is-selected" : ""}`}
            eventHandlers={{
              click(event) {
                event.originalEvent.stopPropagation();
                onSelectLocation(location);
              }
            }}>
            <Popup offset={[0, -4]}>
              <div className="min-w-44 text-ink-strong">
                <p className="instrument-label !text-primary">{t("marine.station")}</p>
                <p className="mt-1 text-sm font-semibold">{location.name}</p>
                <p className="text-xs text-steel">{location.state} · <span className="font-mono">{location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}</span></p>
                <button className="mt-2 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition hover:brightness-110" onClick={() => onSelectLocation(location)}>
                  {t("marine.openForecast")}
                </button>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </Pane>
  );
}
