import { memo, useEffect, useState } from "react";
import { Anchor, ChevronDown, MapPin, Moon, Sun } from "lucide-react";
import { australiaStates } from "../constants/australiaStates.js";
import { resolveLanguage } from "../constants/localization.js";

const CLOCK_TIME_ZONE = "Australia/Sydney";

function useSydneyClock(locale) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // Tick on the minute boundary so the read-out never lags a whole minute.
    let interval;
    const timeout = window.setTimeout(() => {
      setNow(new Date());
      interval = window.setInterval(() => setNow(new Date()), 60_000);
    }, 60_000 - (Date.now() % 60_000));
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  const time = new Intl.DateTimeFormat("en-AU", {
    timeZone: CLOCK_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(now);
  const zone = new Intl.DateTimeFormat("en-AU", { timeZone: CLOCK_TIME_ZONE, timeZoneName: "short" })
    .formatToParts(now)
    .find((part) => part.type === "timeZoneName")?.value ?? "AET";
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: CLOCK_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short"
  }).format(now);

  return { time, zone, date };
}

function TopBar({ darkMode, setDarkMode, language, setLanguage, selectedRegion, setSelectedRegion, t }) {
  const resolvedLanguage = resolveLanguage(language);
  const clock = useSydneyClock(resolvedLanguage === "zh" ? "zh-CN" : "en-AU");
  const currentRegionLabel = australiaStates.find((state) => state.code === selectedRegion)?.label ?? "";

  return (
    <header className="relative z-[740] flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-3 sm:gap-3 md:px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-primary/40 bg-primary/10 text-primary">
          <Anchor size={17} strokeWidth={2.2} aria-hidden="true"/>
        </span>
        <div className="hidden min-w-0 leading-none min-[400px]:block">
          <p className="text-[15px] font-semibold tracking-tight text-ink-strong">SeaMap</p>
          <p className="mt-1 hidden truncate text-[10px] font-medium uppercase tracking-[0.12em] text-steel sm:block">{t("app.subtitle")}</p>
        </div>
      </div>

      <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true"/>

      <label className="relative flex h-8 min-w-0 shrink-0 items-center gap-1.5 rounded-md border border-line bg-raised pl-2 pr-7 text-ink-strong transition focus-within:border-primary hover:border-primary/60">
        <MapPin size={14} className="shrink-0 text-primary" aria-hidden="true"/>
        {/* Visible read-out: code always, full name on wide screens. The native
            select sits transparently on top so the picker still works. */}
        <span className="font-mono text-xs font-semibold" aria-hidden="true">{selectedRegion}</span>
        <span className="hidden truncate text-xs text-steel lg:inline" aria-hidden="true">{currentRegionLabel}</span>
        <select
          aria-label={t("region.label")}
          value={selectedRegion}
          onChange={(event) => setSelectedRegion(event.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0">
          {australiaStates.map((state) => (
            <option key={state.code} value={state.code}>{state.code} · {state.label}</option>
          ))}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2 text-steel" aria-hidden="true"/>
      </label>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <div className="hidden items-baseline gap-2 md:flex" title={t("clock.label")}>
          <span className="text-[11px] text-steel">{clock.date}</span>
          <span className="font-mono text-sm font-semibold tabular-nums text-ink-strong">{clock.time}</span>
          <span className="font-mono text-[10px] font-medium text-steel">{clock.zone}</span>
        </div>

        <span className="hidden h-6 w-px bg-line md:block" aria-hidden="true"/>

        <div className="flex h-8 items-center rounded-md border border-line bg-raised p-0.5" role="group" aria-label={t("language.current")}>
          {[{ id: "en", label: "EN" }, { id: "zh", label: "中" }].map((option) => {
            const active = resolvedLanguage === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                className={`h-full min-w-8 rounded px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? "bg-primary text-on-primary" : "text-steel hover:text-ink-strong"}`}
                onClick={() => setLanguage(option.id)}>
                {option.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          aria-label={darkMode ? t("theme.switchToDay") : t("theme.switchToNight")}
          title={darkMode ? t("theme.switchToDay") : t("theme.switchToNight")}
          className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-raised px-2 text-xs font-semibold text-ink-strong transition hover:border-primary/60 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {darkMode ? <Moon size={15} aria-hidden="true"/> : <Sun size={15} aria-hidden="true"/>}
          <span className="hidden lg:inline">{darkMode ? t("theme.night") : t("theme.day")}</span>
        </button>
      </div>
    </header>
  );
}

export default memo(TopBar);
