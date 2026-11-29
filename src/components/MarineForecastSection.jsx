import { useEffect, useMemo, useState } from "react";
import { LocateFixed, Search, ShipWheel, X } from "lucide-react";
import { fetchMarineLocations } from "../services/marineForecast.js";
import { ToggleRow } from "./ui.jsx";

const forecastStates = ["ALL", "NSW", "QLD", "VIC", "SA", "WA", "TAS", "NT", "ACT"];

export default function MarineForecastSection({
  enabled,
  setEnabled,
  locations,
  setLocations,
  selectedLocation,
  onSelectLocation,
  nearbyMessage,
  t
}) {
  const [state, setState] = useState("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    setStatus("loading");
    setError("");
    fetchMarineLocations({ state, search: debouncedSearch, signal: controller.signal })
      .then((records) => {
        setLocations(records);
        setStatus("ready");
      })
      .catch((requestError) => {
        if (requestError.name === "AbortError") return;
        setError(requestError.message);
        setStatus("error");
      });
    return () => controller.abort();
  }, [enabled, state, debouncedSearch, setLocations]);

  const selectedId = selectedLocation?.id ?? "";
  const resultLabel = useMemo(() => {
    if (status === "loading") return t("marine.locationsLoading");
    return t("marine.locationCount", { count: locations.length });
  }, [locations.length, status, t]);

  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-line bg-surface p-3">
        <ToggleRow checked={enabled} title={t("marine.show")} description={t("marine.sourceShort")} onChange={setEnabled}/>
      </section>

      {enabled && (
        <section className="space-y-2.5 rounded-lg border border-line bg-surface p-3">
          <div className="grid grid-cols-[minmax(0,112px)_minmax(0,1fr)] gap-2">
            <select
              aria-label={t("marine.stateFilter")}
              value={state}
              onChange={(event) => setState(event.target.value)}
              className="h-9 min-w-0 rounded-md border border-line bg-raised px-2 text-xs text-ink-strong outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20">
              {forecastStates.map((code) => (
                <option key={code} value={code}>{code === "ALL" ? t("marine.allAustralia") : code}</option>
              ))}
            </select>
            <label className="relative min-w-0">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-steel" aria-hidden="true"/>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("marine.search")}
                aria-label={t("marine.search")}
                className="h-9 w-full rounded-md border border-line bg-raised pl-8 pr-8 text-xs text-ink-strong outline-none transition placeholder:text-steel focus:border-primary focus:ring-2 focus:ring-primary/20"/>
              {search && (
                <button
                  type="button"
                  aria-label={t("marine.clearSearch")}
                  className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-steel transition hover:text-coral-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  onClick={() => setSearch("")}>
                  <X size={13}/>
                </button>
              )}
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-steel">
            <span className="inline-flex items-center gap-1.5">
              {status === "loading" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"/>}
              {resultLabel}
            </span>
            <span className="flex items-center gap-1"><LocateFixed size={12} aria-hidden="true"/>{t("marine.mapHint")}</span>
          </div>

          {error && <p className="rounded-md border border-coral/40 bg-coral/10 px-2.5 py-2 text-[11px] text-coral-ink">{error}</p>}
          {nearbyMessage && <p className="rounded-md border border-primary/30 bg-primary/10 px-2.5 py-2 text-[11px] text-ink">{nearbyMessage}</p>}

          <div className="-mx-1 max-h-40 space-y-0.5 overflow-y-auto px-1 md:max-h-[max(9rem,calc(100dvh-24rem))]">
            {locations.map((location) => {
              const selected = selectedId === location.id;
              return (
                <button
                  key={location.id}
                  type="button"
                  aria-pressed={selected}
                  className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${selected ? "border-primary bg-primary/10 text-primary" : "border-transparent text-ink-strong hover:border-line hover:bg-raised"}`}
                  onClick={() => onSelectLocation(location)}>
                  <ShipWheel size={14} className={`shrink-0 ${selected ? "text-primary" : "text-steel"}`} aria-hidden="true"/>
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold">{location.name}</span>
                  <span className="font-mono text-[10px] text-steel">{location.state || "AU"}</span>
                </button>
              );
            })}
            {status === "ready" && locations.length === 0 && (
              <p className="py-3 text-center text-[11px] text-steel">{t("marine.noLocations")}</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
