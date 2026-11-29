import { memo, useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { Marker, Pane, Popup } from "react-leaflet";
import {fetchMhlBuoySnapshots} from "../services/mhlWaves.js";
import {formatMeters, formatSeconds, formatWindDirection, formatWindSpeed} from "../services/tides.js";
import WindParticleLayer from "./WindParticleLayer.jsx";
import { oppositeBearing } from "../utils/mapVectors.js";
import { DESKTOP_QUERY, useMediaQuery } from "../hooks/useMediaQuery.js";

function MhlWaveBuoyLayer({ enabled, selectedBuoy, onSelectBuoy, t }) {
  const [buoys, setBuoys] = useState([]);
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    if (!enabled) {
      setBuoys([]);
      setStatus("idle");
      return undefined;
    }

    let mounted = true;
    setStatus("loading");

    fetchMhlBuoySnapshots()
      .then((records) => {
        if (!mounted) return;
        setBuoys(records);
        setStatus("ready");
      })
      .catch(() => {
        if (!mounted) return;
        setStatus("error");
      });

    return () => {
      mounted = false;
    };
  }, [enabled]);

  // One wind sample per buoy; the particle layer interpolates between them.
  // Wind direction is where it blows *from*, particles travel the opposite way.
  const windSamples = useMemo(
    () => buoys
      .filter((buoy) => Number.isFinite(buoy.windDirection))
      .map((buoy) => ({
        lat: buoy.latitude,
        lng: buoy.longitude,
        toBearing: oppositeBearing(buoy.windDirection),
        speed: Number.isFinite(buoy.windSpeed) ? buoy.windSpeed : 12
      })),
    [buoys]
  );
  // On phones / tablets the buoy data opens in a bottom sheet, so the map popup
  // would only duplicate it (and overflow the narrow map).
  const showPopup = useMediaQuery(DESKTOP_QUERY);

  if (!enabled) return null;

  return (
    <>
      <Pane name="mhl-wave-buoys" style={{ zIndex: 560 }}>
        {buoys.map((buoy) => (
          <BuoyMarker
            key={buoy.sitecode}
            buoy={buoy}
            selected={selectedBuoy?.sitecode === buoy.sitecode}
            onSelectBuoy={onSelectBuoy}
            showPopup={showPopup}
            t={t}/>
        ))}
      </Pane>
      <WindParticleLayer
        enabled={enabled && status === "ready" && windSamples.length > 0}
        samples={windSamples}/>
      {status === "error" && (
        <div className="pointer-events-none absolute right-4 top-24 z-[650] rounded-lg border border-coral/40 bg-surface px-3 py-2 text-xs text-[#8B4538] shadow-marine">
          {t("mhl.loadError")}
        </div>
      )}
    </>
  );
}

export default memo(MhlWaveBuoyLayer);

// Memoised so a marker only rebuilds its Leaflet icon when its own reading or
// selection changes, not on every parent render.
const BuoyMarker = memo(function BuoyMarker({ buoy, selected, onSelectBuoy, showPopup, t }) {
  const icon = useMemo(() => buoyIcon(buoy, selected), [buoy, selected]);
  const eventHandlers = useMemo(
    () => ({ click: () => onSelectBuoy?.(buoy) }),
    [buoy, onSelectBuoy]
  );

  return (
    <Marker
      position={[buoy.latitude, buoy.longitude]}
      icon={icon}
      eventHandlers={eventHandlers}>
      {showPopup && (
        <Popup className="mhl-buoy-popup" maxWidth={260}>
          <div className="min-w-[220px] font-sans text-ink-strong">
            <div className="mb-3 flex items-start justify-between gap-3 pr-7">
              <div className="min-w-0">
                <p className="instrument-label !text-primary">
                  {t("mhl.popupTitle")}
                </p>
                <p className="truncate text-base font-semibold text-ink-strong">{buoy.name ?? buoy.sitecode}</p>
              </div>
              <span className="rounded border border-line bg-raised px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">{buoy.sitecode}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <PopupMetric label={t("tide.waveHeight")} value={formatMeters(buoy.waveHeight, t)}/>
              <PopupMetric label={t("tide.wavePeriod")} value={formatSeconds(buoy.wavePeriod, t)}/>
              <PopupMetric label={t("mhl.waveDirection")} value={formatWindDirection(buoy.waveDirection, t)}/>
            </div>
            <p className="mt-3 text-[10px] text-steel">
              {t("mhl.observationSource")}
            </p>
          </div>
        </Popup>
      )}
    </Marker>
  );
});

function PopupMetric({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col justify-between rounded-md border border-line bg-raised px-1.5 py-2 text-center">
      <p className="text-[10px] font-medium leading-3 text-steel [overflow-wrap:anywhere]">{label}</p>
      <p className="mt-1 truncate font-mono text-sm font-semibold tabular-nums text-ink-strong">{value}</p>
    </div>
  );
}

function buoyIcon(buoy, selected) {
  const rotation = Number.isFinite(buoy.waveDirection)
    ? oppositeBearing(buoy.waveDirection)
    : 0;
  const height = Number.isFinite(buoy.waveHeight) ? buoy.waveHeight.toFixed(1) : "--";
  const risk = waveRiskClass(buoy.waveHeight);
  return L.divIcon({
    className: "mhl-buoy-icon",
    html: `
      <button type="button" class="mhl-buoy-button ${risk} ${selected ? "is-selected" : ""}" aria-label="${buoy.name ?? buoy.sitecode}">
        <span class="mhl-buoy-status" aria-hidden="true"></span>
        <span class="mhl-buoy-copy">
          <span class="mhl-buoy-code">${buoy.sitecode.replace("OW", "")}</span>
          <span class="mhl-buoy-height">${height}m</span>
        </span>
        <span class="mhl-buoy-arrow" style="transform: rotate(${rotation}deg)">&#8593;</span>
      </button>
    `,
    iconSize: [76, 38],
    iconAnchor: [38, 19],
    popupAnchor: [0, -26]
  });
}

function waveRiskClass(height) {
  if (!Number.isFinite(height)) return "is-unknown";
  if (height >= 2.5) return "is-danger";
  if (height >= 1.5) return "is-warning";
  if (height >= 1) return "is-caution";
  return "is-calm";
}
