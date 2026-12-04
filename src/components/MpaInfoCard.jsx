import { useState } from "react";
import { AlertTriangle, Ban, ExternalLink, Info, ShieldCheck, Waves, X } from "lucide-react";
import { Badge } from "./ui.jsx";
import { describeFishing, protectedAreaKind, protectedAreaLevel, zoneColorKey } from "../services/protectedAreas.js";

const KIND_LABEL = { park: "mpa.legend.park", reserve: "mpa.legend.reserve", other: "mpa.legend.other" };
const LEVEL_LABEL = { strict: "mpa.level.strict", limited: "mpa.level.limited", managed: "mpa.level.managed", unknown: "mpa.level.unknown" };
const COLOR_TONE = { coral: "coral", amber: "amber", primary: "primary", steel: "steel" };

// Status = icon + label + colour, so meaning never depends on colour alone.
const STATUS = {
  restricted: { icon: Ban, label: "mpa.fishingStatus.restricted", box: "border-coral/40 bg-coral/10", text: "text-coral-ink" },
  limited: { icon: AlertTriangle, label: "mpa.fishingStatus.limited", box: "border-amber/40 bg-amber/10", text: "text-amber-ink" },
  rules: { icon: Info, label: "mpa.fishingStatus.rules", box: "border-primary/30 bg-primary/10", text: "text-primary" },
  check: { icon: Info, label: "mpa.fishingStatus.check", box: "border-line bg-raised", text: "text-ink" }
};

export default function MpaInfoCard({ identify, onClose, onRetry, onCheckTide, t }) {
  if (!identify) return null;

  return (
    <section
      role="dialog"
      aria-label={t("mpa.title")}
      className="absolute inset-x-0 bottom-0 z-[650] max-h-[60%] overflow-y-auto rounded-t-2xl border border-line bg-surface p-4 text-ink-strong shadow-marine-lg sm:inset-x-auto sm:bottom-4 sm:left-4 sm:w-96 sm:max-w-[calc(100%-2rem)] sm:rounded-2xl">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck size={16} aria-hidden="true"/>
          </span>
          <h2 className="text-sm font-semibold">{t("mpa.title")}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("mpa.close")}
          className="grid h-11 w-11 shrink-0 -translate-y-2 translate-x-2 place-items-center rounded-lg text-steel transition hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <X size={18} aria-hidden="true"/>
        </button>
      </div>

      {identify.status === "loading" && <Skeleton label={t("mpa.loading")}/>}

      {identify.status === "error" && (
        <div className="mt-3 space-y-2">
          <p className="rounded-lg border border-amber/40 bg-amber/10 px-3 py-2 text-xs text-amber-ink">{t("mpa.queryError")}</p>
          {identify.message && <p className="break-words font-mono text-[11px] text-steel">{identify.message}</p>}
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 w-full rounded-lg border border-line bg-raised px-3 text-sm font-semibold transition hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {t("mpa.retry")}
          </button>
        </div>
      )}

      {identify.status === "ready" && (
        <Results key={`${identify.latlng.lat},${identify.latlng.lng}`} results={identify.results} latlng={identify.latlng} onCheckTide={onCheckTide} t={t}/>
      )}
    </section>
  );
}

function Skeleton({ label }) {
  return (
    <div className="mt-3 space-y-2" role="status" aria-label={label}>
      <div className="h-4 w-2/3 animate-pulse rounded bg-raised"/>
      <div className="h-3 w-1/2 animate-pulse rounded bg-raised"/>
      <div className="h-16 w-full animate-pulse rounded-xl bg-raised"/>
      <p className="text-[11px] text-steel">{label}</p>
    </div>
  );
}

function Results({ results, latlng, onCheckTide, t }) {
  const [index, setIndex] = useState(0);
  const attributes = results[Math.min(index, results.length - 1)];
  const kind = protectedAreaKind(attributes);
  const level = protectedAreaLevel(attributes);
  const fishing = describeFishing(attributes, t);
  const status = STATUS[fishing.status] ?? STATUS.check;
  const StatusIcon = status.icon;
  const zone = attributes.COMMENTS ?? attributes.ZONE_TYPE;

  return (
    <div className="mt-3 space-y-3">
      {results.length > 1 && (
        <div>
          <p className="mb-1.5 text-xs text-steel">{t("mpa.overlapCount", { count: results.length })}</p>
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {results.map((item, itemIndex) => (
              <button
                key={`${item.NAME}-${itemIndex}`}
                type="button"
                role="tab"
                aria-selected={itemIndex === index}
                onClick={() => setIndex(itemIndex)}
                className={`min-h-11 max-w-full truncate rounded-lg border px-3 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  itemIndex === index ? "border-primary bg-primary/10 text-primary" : "border-line bg-raised text-ink hover:border-primary/60"}`}>
                {item.NAME ?? t("notAvailable")}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="steel">{t(KIND_LABEL[kind])}</Badge>
          <Badge tone={COLOR_TONE[zoneColorKey(attributes)]}>{attributes.ZONE_TYPE ?? t(LEVEL_LABEL[level])}</Badge>
        </div>
        <p className="mt-1.5 text-base font-semibold leading-snug">{attributes.NAME ?? t("notAvailable")}</p>
      </div>

      {(zone || attributes.AUTHORITY) && (
        <dl className="space-y-1 text-xs">
          {zone && <Row label={t("mpa.zone")} value={zone}/>}
          {attributes.AUTHORITY && <Row label={t("mpa.authority")} value={attributes.AUTHORITY}/>}
        </dl>
      )}

      <div className={`rounded-xl border p-3 ${status.box}`}>
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${status.text}`}>
          <StatusIcon size={14} aria-hidden="true"/>
          {t("mpa.fishing")}: {t(status.label)}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-strong">{fishing.text}</p>
        {fishing.note && (
          <p className="mt-2 rounded-lg border border-amber/40 bg-amber/10 px-2.5 py-2 text-xs text-amber-ink">{fishing.note}</p>
        )}
        {fishing.url && (
          <a
            href={fishing.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary underline decoration-primary/40 underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {t("mpa.officialRules")}<ExternalLink size={12} aria-hidden="true"/>
          </a>
        )}
      </div>

      <p className="text-[11px] leading-relaxed text-steel">{t("mpa.disclaimer")}</p>

      {onCheckTide && (
        <button
          type="button"
          onClick={() => onCheckTide(latlng)}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line bg-raised px-3 text-sm font-semibold transition hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <Waves size={15} aria-hidden="true"/>{t("mpa.checkTide")}
        </button>
      )}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2">
      <dt className="w-20 shrink-0 text-steel">{label}</dt>
      <dd className="min-w-0 text-ink-strong">{value}</dd>
    </div>
  );
}
