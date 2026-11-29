import { X } from "lucide-react";

// Console panel container. On md+ it slides out over the left edge of the map
// next to the nav rail; on phones it is a bottom sheet above the tab bar.
export default function PanelShell({ panel, open, onClose, t, children }) {
  const PanelIcon = panel.icon;

  return (
    <aside
      aria-label={panel.title}
      aria-hidden={!open}
      inert={!open}
      className={`absolute z-[720] flex flex-col overflow-hidden border-line bg-bg/[0.97] shadow-marine-lg backdrop-blur-xl transition duration-200 ease-out
        inset-x-0 bottom-0 max-h-[78%] rounded-t-xl border-t
        md:inset-x-auto md:bottom-0 md:left-0 md:top-0 md:max-h-none md:w-[340px] md:rounded-none md:border-r md:border-t-0
        ${open ? "translate-y-0 opacity-100 md:translate-x-0" : "pointer-events-none translate-y-6 opacity-0 md:-translate-x-6 md:translate-y-0"}`}>
      <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line md:hidden" aria-hidden="true"/>
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-primary/30 bg-primary/10 text-primary">
          <PanelIcon size={16} aria-hidden="true"/>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-ink-strong">{panel.title}</h2>
          <p className="truncate text-[11px] text-steel">{panel.subtitle}</p>
        </div>
        <button type="button" onClick={onClose} aria-label={t("panel.close")} title={t("panel.close")}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-steel transition hover:bg-raised hover:text-ink-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <X size={17} aria-hidden="true"/>
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">
        {children}
      </div>
    </aside>
  );
}
