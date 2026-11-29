import { memo } from "react";
import { AlertTriangle } from "lucide-react";
import { useMapTelemetry } from "../state/mapTelemetry.js";

function formatCoordinate(value, positive, negative) {
  if (!Number.isFinite(value)) return "—";
  const hemisphere = value < 0 ? negative : positive;
  return `${Math.abs(value).toFixed(5)}° ${hemisphere}`;
}

function Readout({ label, value, className = "" }) {
  return (
    <span className={`flex items-baseline gap-1.5 whitespace-nowrap ${className}`}>
      <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-steel">{label}</span>
      <span className="font-mono text-[11px] font-medium tabular-nums text-ink-strong">{value}</span>
    </span>
  );
}

function StatusBar({ activeLayers, t }) {
  const telemetry = useMapTelemetry();
  const lidarValue = !telemetry.lidarEnabled
    ? t("telemetry.off")
    : telemetry.lidarStatus === "ready"
      ? `${telemetry.lidarPolygons} ${t("telemetry.polygons")}`
      : t(`telemetry.${telemetry.lidarStatus}`);

  return (
    <footer className="relative z-[740] hidden h-8 shrink-0 items-center gap-4 overflow-hidden border-t border-line bg-surface px-4 md:flex">
      <Readout label={t("telemetry.lat")} value={formatCoordinate(telemetry.lat, "N", "S")} className="w-[150px]"/>
      <Readout label={t("telemetry.lng")} value={formatCoordinate(telemetry.lng, "E", "W")} className="w-[160px]"/>
      <Readout label={t("telemetry.zoom")} value={String(telemetry.zoom).padStart(2, "0")}/>
      <span className="h-4 w-px bg-line" aria-hidden="true"/>
      <Readout label={t("telemetry.lidar")} value={lidarValue}/>
      <span className="hidden h-4 w-px bg-line lg:block" aria-hidden="true"/>
      <div className="hidden min-w-0 items-center gap-1.5 lg:flex">
        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-steel">{t("status.activeLayers")}</span>
        {activeLayers.length ? activeLayers.map((layer) => (
          <span key={layer} className="rounded border border-primary/30 bg-primary/10 px-1.5 py-px font-mono text-[10px] font-medium text-primary">
            {t(`layerName.${layer}`)}
          </span>
        )) : <span className="text-[11px] text-steel">{t("status.noLayers")}</span>}
      </div>
      <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-amber-ink">
        <AlertTriangle size={12} aria-hidden="true"/>
        {t("status.notForNavigation")}
      </span>
    </footer>
  );
}

export default memo(StatusBar);
