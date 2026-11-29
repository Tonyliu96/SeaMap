import ResizablePanelHandle, { useResizablePanel } from "./ResizablePanelHandle.jsx";

// Container for the station / buoy data panels. Docked: fills the right-hand
// column on desktop. Otherwise: a resizable bottom sheet over the map.
export default function DataPane({ docked, storageKey, initialHeight, minHeight, label, children }) {
  // First-open height leaves a useful slice of map visible on short screens.
  const startHeight = typeof window === "undefined"
    ? initialHeight
    : Math.max(minHeight, Math.min(initialHeight, Math.round(window.innerHeight * 0.58)));
  const size = useResizablePanel(storageKey, startHeight, minHeight);

  if (docked) {
    return (
      <section aria-label={label} className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-surface">
        {children}
      </section>
    );
  }

  return (
    <section
      aria-label={label}
      className="absolute inset-x-0 bottom-0 z-[705] flex min-h-[200px] flex-col overflow-hidden rounded-t-xl border-t border-line bg-surface/[0.98] pt-3 shadow-marine-lg backdrop-blur-xl md:inset-x-3 md:bottom-3 md:rounded-xl md:border"
      style={{ height: `${size.height}px` }}>
      <ResizablePanelHandle onPointerDown={size.onPointerDown} resizeBy={size.resizeBy} label={label}/>
      {children}
    </section>
  );
}
