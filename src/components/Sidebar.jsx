import { memo, useEffect, useState } from "react";
import { Check, ChevronsUpDown, ExternalLink, Languages, Map, Moon, Satellite, SlidersHorizontal, Sun } from "lucide-react";
import { loadNswLidarCatalog } from "../services/nswLidar.js";
import { languageOptions } from "../constants/localization.js";
import MarineForecastSection from "./MarineForecastSection.jsx";
import PanelShell from "./PanelShell.jsx";
import { ToggleRow } from "./ui.jsx";

const baseMaps = [
  { id: "streets", labelKey: "base.streets", icon: Map },
  { id: "satellite", labelKey: "base.satellite", icon: Satellite }
];

/* ---------------------------------------------------------------------------
 * Navigation: a vertical rail beside the map on md+, a bottom tab bar on phones.
 * ------------------------------------------------------------------------- */
export const NavRail = memo(function NavRail({ variant, panels, activeSection, panelOpen, activity, onSelect, t }) {
  const rail = variant === "rail";

  return (
    <nav
      aria-label={t("nav.label")}
      className={rail
        ? "relative z-[730] hidden w-[68px] shrink-0 flex-col items-stretch gap-1 border-r border-line bg-surface py-2 md:flex"
        : "relative z-[730] flex h-16 shrink-0 items-stretch justify-around border-t border-line bg-surface px-1 pb-[env(safe-area-inset-bottom)] md:hidden"}>
      {panels.map((item) => {
        const Icon = item.icon;
        const selected = panelOpen && activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={`${item.title}. ${item.subtitle}`}
            aria-pressed={selected}
            title={rail ? item.title : undefined}
            onClick={() => onSelect(item.id)}
            className={`group relative flex flex-col items-center justify-center gap-1 transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${rail ? "mx-1.5 h-[58px] rounded-md" : "min-w-0 flex-1"} ${selected ? "text-primary" : "text-steel hover:text-ink-strong"} ${rail && selected ? "bg-primary/10" : ""} ${rail && !selected ? "hover:bg-raised" : ""}`}>
            {/* Active indicator: left edge on the rail, top edge on the tab bar. */}
            <span aria-hidden="true" className={`absolute rounded-full bg-primary transition-opacity ${selected ? "opacity-100" : "opacity-0"} ${rail ? "-left-1.5 top-2 bottom-2 w-[3px]" : "left-1/2 top-0 h-[3px] w-8 -translate-x-1/2"}`}/>
            <span className="relative">
              <Icon className="h-[21px] w-[21px]" strokeWidth={selected ? 2.2 : 1.8} aria-hidden="true"/>
              {activity[item.id] && <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full border-2 border-surface bg-signal" aria-hidden="true"/>}
            </span>
            <span className="max-w-full truncate px-0.5 text-[10px] font-medium leading-none">{item.shortTitle}</span>
          </button>
        );
      })}
    </nav>
  );
});

/* ---------------------------------------------------------------------------
 * Console: the panel content for whichever section is active.
 * ------------------------------------------------------------------------- */
function ConsolePanel({
  panel,
  open,
  onClose,
  darkMode,
  setDarkMode,
  language,
  setLanguage,
  t,
  baseMap,
  setBaseMap,
  lidarEnabled,
  setLidarEnabled,
  bathymetryEnabled,
  setBathymetryEnabled,
  showBathymetryDem,
  setShowBathymetryDem,
  showIsobaths,
  setShowIsobaths,
  showAhoDepths,
  setShowAhoDepths,
  bathymetryOpacity,
  setBathymetryOpacity,
  marineProtectedEnabled,
  setMarineProtectedEnabled,
  marineProtectedOpacity,
  setMarineProtectedOpacity,
  selectedRegion,
  marineForecastEnabled,
  setMarineForecastEnabled,
  marineForecastLocations,
  setMarineForecastLocations,
  selectedMarineLocation,
  onSelectMarineLocation,
  marineNearbyMessage
}) {
  const [lidarCatalog, setLidarCatalog] = useState([]);
  const [catalogStatus, setCatalogStatus] = useState("idle");
  const [catalogOpen, setCatalogOpen] = useState(false);
  const isNsw = selectedRegion === "NSW";
  const section = panel.id;

  // The catalog is only needed on the Data panel, so fetch it the first time that opens.
  useEffect(() => {
    if (section !== "data" || !open || catalogStatus !== "idle") return undefined;
    let mounted = true;
    setCatalogStatus("loading");
    loadNswLidarCatalog()
      .then((records) => {
        if (!mounted) return;
        setLidarCatalog(records);
        setCatalogStatus("ready");
      })
      .catch(() => {
        if (mounted) setCatalogStatus("error");
      });
    return () => {
      mounted = false;
    };
  }, [section, open, catalogStatus]);

  return (
    <PanelShell panel={panel} open={open} onClose={onClose} t={t}>
      {section === "map" && <>
        <Section title={t("map.style")}>
          <div className="grid grid-cols-2 gap-2">
            {baseMaps.map((item) => {
              const Icon = item.icon;
              const active = baseMap === item.id;
              return (
                <button key={item.id} type="button" aria-pressed={active}
                    className={`relative flex min-h-[76px] flex-col items-start justify-between rounded-md border p-2.5 text-left text-xs font-semibold transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? "border-primary bg-primary/10 text-primary" : "border-line bg-raised text-ink hover:border-primary/60 hover:text-ink-strong"}`}
                    onClick={() => setBaseMap(item.id)}>
                  <Icon size={18} aria-hidden="true"/>
                  <span className="leading-snug">{t(item.labelKey)}</span>
                  {active && <Check size={14} className="absolute right-2 top-2" aria-hidden="true"/>}
                </button>
              );
            })}
          </div>
        </Section>

        <Section title={t("section.display")}>
          <div className="space-y-3">
            <FieldLabel icon={Languages} label={t("language.current")}>
              <select value={language} onChange={(event) => setLanguage(event.target.value)} className={selectClass}>
                {languageOptions.map((option) => (
                  <option key={option.id} value={option.id}>{t(option.labelKey)}</option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel icon={darkMode ? Moon : Sun} label={t("display.theme")} as="div">
              <Segmented
                value={darkMode ? "night" : "day"}
                onChange={(value) => setDarkMode(value === "night")}
                options={[{ id: "day", label: t("theme.day"), icon: Sun }, { id: "night", label: t("theme.night"), icon: Moon }]}/>
            </FieldLabel>
          </div>
        </Section>
      </>}

      {section === "layers" && <>
        <Section>
          <ToggleRow checked={bathymetryEnabled} title={t("bathymetry.show")}
              description={isNsw ? t("bathymetry.nswSource") : t("bathymetry.ausSource")}
              onChange={setBathymetryEnabled}/>
        </Section>
        <Section title={t("layer.title")} dimmed={!bathymetryEnabled}>
          <div className="space-y-1.5">
            <LayerCheck label={t("bathymetry.dem")} checked={showBathymetryDem} disabled={!bathymetryEnabled} onChange={setShowBathymetryDem}/>
            <LayerCheck label={t("bathymetry.isobaths")} checked={showIsobaths} disabled={!bathymetryEnabled || !isNsw} onChange={setShowIsobaths}/>
            <LayerCheck label={t("bathymetry.ahoDepths")} checked={showAhoDepths} disabled={!bathymetryEnabled} onChange={setShowAhoDepths}/>
          </div>
          {showAhoDepths && <Note tone="amber">{t("bathymetry.ahoNote")}</Note>}
          {!isNsw && <Note>{t("bathymetry.nonNswNote")}</Note>}
          <SliderField label={t("opacity")} value={bathymetryOpacity} disabled={!bathymetryEnabled} onChange={setBathymetryOpacity}/>
        </Section>
      </>}

      {section === "protected" && <>
        <Section>
          <ToggleRow checked={marineProtectedEnabled} title={t("mpa.show")} description={t("mpa.source")}
              onChange={setMarineProtectedEnabled}/>
        </Section>
        <Section dimmed={!marineProtectedEnabled}>
          <SliderField label={t("opacity")} value={marineProtectedOpacity} disabled={!marineProtectedEnabled} onChange={setMarineProtectedOpacity}/>
        </Section>
        <Section dimmed={!marineProtectedEnabled}>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-steel">{t("mpa.legend.level")}</p>
          <ul className="space-y-2 text-sm text-ink-strong">
            <li className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-6 shrink-0 rounded border-2 border-coral bg-coral/30"/>{t("mpa.zone.sanctuary")}</li>
            <li className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-6 shrink-0 rounded border-2 border-amber bg-amber/30"/>{t("mpa.zone.habitat")}</li>
            <li className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-6 shrink-0 rounded border-2 border-primary bg-primary/30"/>{t("mpa.zone.general")}</li>
            <li className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-6 shrink-0 rounded border-2 border-steel bg-steel/30"/>{t("mpa.zone.special")}</li>
          </ul>
          <p className="mb-2 mt-4 text-[11px] font-medium uppercase tracking-wide text-steel">{t("mpa.legend.kind")}</p>
          <ul className="space-y-2 text-sm text-ink-strong">
            <li className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-6 shrink-0 rounded border-2 border-solid border-ink bg-raised"/>{t("mpa.legend.park")}</li>
            <li className="flex items-center gap-2"><span aria-hidden="true" className="h-4 w-6 shrink-0 rounded border-2 border-dashed border-ink bg-raised"/>{t("mpa.legend.reserve")}</li>
          </ul>
          <p className="mt-3 text-xs text-steel">{t("mpa.hint")}</p>
        </Section>
      </>}

      {section === "forecast" &&
        <MarineForecastSection
          enabled={marineForecastEnabled}
          setEnabled={setMarineForecastEnabled}
          locations={marineForecastLocations}
          setLocations={setMarineForecastLocations}
          selectedLocation={selectedMarineLocation}
          onSelectLocation={onSelectMarineLocation}
          nearbyMessage={marineNearbyMessage}
          t={t}/>}

      {section === "data" && <>
        <Section>
          <ToggleRow checked={lidarEnabled && isNsw} disabled={!isNsw} title={t("lidar.show")} description={t("lidar.note")}
              onChange={setLidarEnabled}/>
        </Section>
        <Section padded={false}>
          <button type="button" aria-expanded={catalogOpen}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-xs font-semibold text-ink-strong transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              onClick={() => setCatalogOpen((value) => !value)}>
            <span>{t("lidar.links")}{" "}
              <span className="font-mono text-steel">{catalogStatus === "ready" ? `(${lidarCatalog.length})` : catalogStatus === "loading" ? "…" : ""}</span>
            </span>
            <ChevronsUpDown size={14} className={`shrink-0 text-primary transition ${catalogOpen ? "rotate-180" : ""}`} aria-hidden="true"/>
          </button>
          {catalogOpen && (
            <div className="max-h-[min(22rem,50dvh)] divide-y divide-line overflow-y-auto overscroll-contain border-t border-line">
              {lidarCatalog.map((record) => (
                <a key={`${record.id}-${record.tile}`} href={record.metadataUrl} target="_blank" rel="noreferrer"
                    className="group flex items-start justify-between gap-2 px-3 py-2 transition hover:bg-primary/5">
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-ink-strong">{record.location}</span>
                    <span className="block truncate text-[10px] text-steel">{record.project} · <span className="font-mono">{record.captured ?? t("unknownDate")}</span></span>
                  </span>
                  <ExternalLink size={13} className="mt-0.5 shrink-0 text-steel transition group-hover:text-primary" aria-hidden="true"/>
                </a>
              ))}
              {catalogStatus === "error" && <p className="px-3 py-2 text-xs text-coral-ink">{t("lidar.error")}</p>}
            </div>
          )}
        </Section>
      </>}
    </PanelShell>
  );
}

export default memo(ConsolePanel);

/* ---------------------------------------------------------------------------
 * Console building blocks.
 * ------------------------------------------------------------------------- */
const selectClass = "h-10 w-full rounded-md border border-line bg-raised px-2.5 text-sm text-ink-strong outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

function Section({ title, children, dimmed = false, padded = true }) {
  return (
    <section className={`rounded-lg border border-line bg-surface transition-opacity ${dimmed ? "opacity-55" : ""}`}>
      {title && <h3 className="instrument-label border-b border-line px-3 py-2">{title}</h3>}
      <div className={padded ? "space-y-3 p-3" : ""}>{children}</div>
    </section>
  );
}

function FieldLabel({ icon: Icon, label, children, as: Component = "label" }) {
  return (
    <Component className="block">
      <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-steel">
        {Icon && <Icon size={13} aria-hidden="true"/>}{label}
      </span>
      {children}
    </Component>
  );
}

function Segmented({ value, onChange, options }) {
  return (
    <div className="grid grid-flow-col gap-1 rounded-md border border-line bg-raised p-1">
      {options.map((option) => {
        const Icon = option.icon;
        const active = option.id === value;
        return (
          <button key={option.id} type="button" aria-pressed={active}
              className={`flex h-8 items-center justify-center gap-1.5 rounded text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? "bg-primary text-on-primary shadow-sm" : "text-steel hover:text-ink-strong"}`}
              onClick={() => onChange(option.id)}>
            {Icon && <Icon size={14} aria-hidden="true"/>}{option.label}
          </button>
        );
      })}
    </div>
  );
}

function LayerCheck({ label, checked, disabled, onChange }) {
  return (
    <label className={`flex items-center gap-2.5 rounded-md border px-2.5 py-2 text-xs transition ${checked && !disabled ? "border-primary/50 bg-primary/5 text-ink-strong" : "border-line text-ink"} ${disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer hover:border-primary/60"}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="peer sr-only"/>
      <span aria-hidden="true" className={`grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary ${checked ? "border-primary bg-primary text-on-primary" : "border-steel/60 bg-raised"}`}>
        {checked && <Check size={11} strokeWidth={3}/>}
      </span>
      <span className="min-w-0 leading-snug">{label}</span>
    </label>
  );
}

function Note({ tone = "info", children }) {
  const tones = {
    info: "border-line bg-raised text-ink",
    amber: "border-amber/40 bg-amber/10 text-amber-ink"
  };
  return <p className={`rounded-md border px-2.5 py-2 text-[11px] leading-5 ${tones[tone]}`}>{children}</p>;
}

function SliderField({ label, value, disabled, onChange }) {
  return (
    <div className={disabled ? "opacity-50" : ""}>
      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-steel"><SlidersHorizontal size={13} aria-hidden="true"/>{label}</span>
        <span className="font-mono font-semibold tabular-nums text-primary">{value}%</span>
      </div>
      <input type="range" min="10" max="100" value={value} disabled={disabled} aria-label={label}
          onChange={(event) => onChange(Number(event.target.value))}
          style={{ "--fill": `${((value - 10) / 90) * 100}%` }}
          className="instrument-range w-full disabled:cursor-not-allowed"/>
    </div>
  );
}
