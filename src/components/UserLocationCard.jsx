import { AlertTriangle, Compass, LoaderCircle, MapPin, Navigation, ShieldCheck, X } from "lucide-react";
import { formatMeters, formatSeconds, formatWindDirection, formatWindSpeed } from "../services/tides.js";

// Floating card that explains what the locate button found. Position-only
// state lives in App; this component just renders it.
export default function UserLocationCard({ location, onClose, onRetry, onViewForecast, t }) {
  const { status, error, position, info, infoStatus, nearest, nearestStatus, areas } = location;
  if (status === "idle") return null;

  const failed = status === "error";

  return (
    <section
      role="status"
      aria-live="polite"
      aria-label={t("locate.title")}
      className="absolute left-3 right-16 top-3 z-[650] max-h-[70%] overflow-y-auto rounded-2xl border border-line bg-surface p-3 text-ink-strong shadow-marine-lg sm:left-auto sm:right-16 sm:w-80">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${failed ? "bg-amber/20 text-amber-ink" : "bg-primary/10 text-primary"}`}>
            {failed ? <AlertTriangle size={16} aria-hidden="true"/> : <Navigation size={16} aria-hidden="true"/>}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">{t("locate.title")}</h2>
            {position && (
              <p className="truncate font-mono text-[11px] text-steel">
                {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("locate.close")}
          className="grid h-11 w-11 shrink-0 -translate-y-1 translate-x-1 place-items-center rounded-lg text-steel transition hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <X size={18} aria-hidden="true"/>
        </button>
      </div>

      {status === "locating" && (
        <p className="mt-2 flex items-center gap-2 text-xs text-steel">
          <LoaderCircle size={14} className="animate-spin" aria-hidden="true"/>{t("locate.locating")}
        </p>
      )}

      {failed && (
        <div className="mt-2 space-y-2">
          <p className="rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-xs text-amber-ink">{t(`locate.${error}`)}</p>
          {error !== "outside" && error !== "unsupported" && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-11 w-full rounded-lg border border-line bg-raised px-3 text-sm font-semibold text-ink-strong transition hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {t("locate.retry")}
            </button>
          )}
        </div>
      )}

      {status === "ready" && position && (
        <div className="mt-2 space-y-3">
          <p className="text-[11px] text-steel">
            {t("locate.accuracy", { meters: Math.round(position.accuracy) })}
          </p>

          <div>
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-steel">{t("locate.conditions")}</p>
            {infoStatus === "loading" && (
              <p className="flex items-center gap-2 text-xs text-steel">
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true"/>{t("locate.loadingConditions")}
              </p>
            )}
            {infoStatus === "error" && (
              <p className="rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-xs text-amber-ink">{t("locate.conditionsError")}</p>
            )}
            {infoStatus === "ready" && info && (
              <dl className="grid grid-cols-2 gap-2">
                <Metric label={t("tide.seaLevel")} value={formatMeters(info.currentSeaLevel, t)}/>
                <Metric label={t("tide.waveHeight")} value={formatMeters(info.waveHeight, t)}/>
                <Metric label={t("tide.wavePeriod")} value={formatSeconds(info.wavePeriod, t)}/>
                <Metric label={t("tide.windSpeed")} value={formatWindSpeed(info.windSpeed, t)}/>
                <Metric className="col-span-2" label={t("tide.windDirection")} value={formatWindDirection(info.windDirection, t)}/>
              </dl>
            )}
          </div>

          {areas && (
            <p className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${areas.length ? "border-primary/30 bg-primary/10 text-ink-strong" : "border-line bg-raised text-steel"}`}>
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>
              <span>
                {areas.length
                  ? t("locate.inside", { name: areas.map((area) => area.name).filter(Boolean).join(", ") })
                  : t("locate.notInside")}
              </span>
            </p>
          )}

          {nearestStatus === "ready" && nearest && (
            <div className="rounded-xl border border-line bg-raised p-2.5">
              <p className="text-[11px] font-medium uppercase tracking-wide text-steel">{t("locate.nearest")}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
                <MapPin size={14} className="shrink-0 text-primary" aria-hidden="true"/>
                <span className="truncate">{nearest.name}</span>
              </p>
              {Number.isFinite(nearest.distanceKm) && (
                <p className="text-[11px] text-steel">{t("locate.distance", { distance: nearest.distanceKm.toFixed(1) })}</p>
              )}
              <button
                type="button"
                onClick={() => onViewForecast(nearest)}
                className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-3 text-sm font-semibold text-on-primary transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <Compass size={15} aria-hidden="true"/>{t("locate.viewForecast")}
              </button>
            </div>
          )}
          {nearestStatus === "none" && <p className="text-xs text-steel">{t("locate.noStation")}</p>}

          <p className="text-[11px] text-steel">{t("locate.privacy")}</p>
        </div>
      )}
    </section>
  );
}

function Metric({ label, value, className = "" }) {
  return (
    <div className={`rounded-lg border border-line bg-raised px-2.5 py-2 ${className}`}>
      <dt className="text-[11px] text-steel">{label}</dt>
      <dd className="font-mono text-sm font-semibold text-ink-strong">{value}</dd>
    </div>
  );
}
