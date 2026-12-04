import { AlertTriangle, ArrowDown, ArrowUp, LoaderCircle, Waves, X } from "lucide-react";
import {
  formatMeters,
  formatSeconds,
  formatTideTime,
  formatWindDirection,
  formatWindSpeed,
  groupThreeDayTideEvents
} from "../services/tides.js";

// Card for the right-click / "tide here" lookup. It shares the bottom-left
// slot (bottom sheet on phones) with the protected-area card.
export default function TideInfoCard({ selection, onClose, onRetry, t }) {
  if (!selection) return null;

  const { status, coordinate, info } = selection;
  const coordinateText = `${coordinate.lat.toFixed(5)}, ${coordinate.lng.toFixed(5)}`;
  const failed = status === "error" || (status === "ready" && !info);
  const groups = status === "ready" && info ? groupThreeDayTideEvents(info) : [];

  return (
    <section
      role="dialog"
      aria-label={t("tide.selectedTitle")}
      className="absolute inset-x-0 bottom-0 z-[650] max-h-[65%] overflow-y-auto rounded-t-2xl border border-line bg-surface p-4 text-ink-strong shadow-marine-lg sm:inset-x-auto sm:bottom-4 sm:left-4 sm:w-96 sm:max-w-[calc(100%-2rem)] sm:rounded-2xl">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <Waves size={16} aria-hidden="true"/>
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold">{t("tide.selectedTitle")}</h2>
            <p className="truncate font-mono text-[11px] text-steel">{coordinateText}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("mpa.close")}
          className="grid h-11 w-11 shrink-0 -translate-y-2 translate-x-2 place-items-center rounded-lg text-steel transition hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <X size={18} aria-hidden="true"/>
        </button>
      </div>

      {status === "loading" && (
        <div className="mt-3 space-y-2" role="status" aria-label={t("tide.loadingLocation")}>
          <div className="h-14 w-full animate-pulse rounded-xl bg-raised"/>
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((index) => <div key={index} className="h-12 animate-pulse rounded-lg bg-raised"/>)}
          </div>
          <p className="flex items-center gap-2 text-[11px] text-steel">
            <LoaderCircle size={13} className="animate-spin" aria-hidden="true"/>{t("tide.loadingLocation")}
          </p>
        </div>
      )}

      {failed && (
        <div className="mt-3 space-y-2">
          <p className="flex items-start gap-2 rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-xs text-amber-ink">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true"/>{t("tide.errorLocation")}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 w-full rounded-lg border border-line bg-raised px-3 text-sm font-semibold transition hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {t("mpa.retry")}
          </button>
        </div>
      )}

      {status === "ready" && info && (
        <div className="mt-3 space-y-3">
          <div className="flex items-end justify-between rounded-xl border border-line bg-raised p-3">
            <span className="text-xs text-steel">{t("tide.seaLevel")}</span>
            <strong className="font-mono text-xl font-semibold">{formatMeters(info.currentSeaLevel, t)}</strong>
          </div>

          <dl className="grid grid-cols-2 gap-2">
            <Metric label={t("tide.waveHeight")} value={formatMeters(info.waveHeight, t)}/>
            <Metric label={t("tide.wavePeriod")} value={formatSeconds(info.wavePeriod, t)}/>
            <Metric label={t("tide.windSpeed")} value={formatWindSpeed(info.windSpeed, t)}/>
            <Metric label={t("tide.windDirection")} value={formatWindDirection(info.windDirection, t)}/>
          </dl>

          <div className="rounded-xl border border-line bg-raised p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">{t("tide.nextThreeDays")}</p>
            {groups.length ? (
              <div className="mt-2 max-h-40 space-y-2.5 overflow-y-auto">
                {groups.map((group) => (
                  <div key={group.key}>
                    <p className="text-[11px] font-semibold text-ink">{group.label}</p>
                    <ul className="mt-1 space-y-1">
                      {group.events.map((event) => {
                        const high = event.kind === "high";
                        const Arrow = high ? ArrowUp : ArrowDown;
                        return (
                          <li key={event.time.getTime()} className="grid grid-cols-[72px_1fr_auto] items-center gap-2 font-mono text-xs">
                            <span className={`flex items-center gap-1 font-sans font-medium ${high ? "text-primary" : "text-ink"}`}>
                              <Arrow size={12} aria-hidden="true"/>{t(high ? "tide.high" : "tide.low")}
                            </span>
                            <span className="text-steel">{formatTideTime(event.time)}</span>
                            <strong className="text-ink-strong">{formatMeters(event.height, t)}</strong>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-steel">{t("notAvailable")}</p>
            )}
          </div>

          {info.wavePoint && (
            <p className="rounded-lg bg-primary/10 px-3 py-2 text-[11px] text-ink">
              {t("tide.nearshorePoint", {
                name: info.wavePoint.name ?? info.wavePoint.sitecode,
                id: info.wavePoint.sitecode ?? info.wavePoint.id,
                distance: info.wavePointDistanceKm?.toFixed(1) ?? t("notAvailable")
              })}
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-steel">{t("tide.popupNote")}</p>
        </div>
      )}
    </section>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-lg border border-line bg-raised px-2.5 py-2">
      <dt className="text-[11px] text-steel">{label}</dt>
      <dd className="font-mono text-sm font-semibold">{value}</dd>
    </div>
  );
}
