import { LoaderCircle, LocateFixed } from "lucide-react";

export default function LocateButton({ status, onLocate, onRefocus, t }) {
  const locating = status === "locating";
  const active = status === "ready";

  // First tap starts tracking; later taps re-centre. The card's close button stops tracking.
  const handleClick = () => (active ? onRefocus() : onLocate());

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={t("locate.button")}
      aria-pressed={active}
      title={t("locate.button")}
      className={`absolute right-[9px] top-[96px] z-[650] grid h-11 w-11 place-items-center rounded-lg border shadow-marine transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        active ? "border-primary bg-primary text-on-primary" : "border-line bg-surface/95 text-ink-strong hover:border-primary/60 hover:text-primary"}`}>
      {locating
        ? <LoaderCircle size={20} className="animate-spin" aria-hidden="true"/>
        : <LocateFixed size={20} aria-hidden="true"/>}
    </button>
  );
}
