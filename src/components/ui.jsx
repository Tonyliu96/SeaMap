export function Card({ as: Component = "div", className = "", children, ...props }) {
  return (
    <Component className={`rounded-lg border border-line bg-surface ${className}`} {...props}>
      {children}
    </Component>
  );
}

export function Badge({ tone = "primary", className = "", children, ...props }) {
  const tones = {
    primary: "border-primary/30 bg-primary/10 text-primary",
    steel: "border-line bg-raised text-ink",
    amber: "border-amber/40 bg-amber/10 text-amber-ink",
    coral: "border-coral/40 bg-coral/10 text-coral-ink"
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium ${tones[tone] ?? tones.primary} ${className}`}
      {...props}>
      {children}
    </span>
  );
}

export function IconButton({ className = "", children, ...props }) {
  return (
    <button
      type="button"
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-raised text-steel transition duration-150 hover:border-primary/60 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
      {...props}>
      {children}
    </button>
  );
}

export function Button({ variant = "primary", className = "", children, ...props }) {
  const variants = {
    primary: "border-primary bg-primary text-on-primary hover:brightness-110",
    secondary: "border-line bg-raised text-ink-strong hover:border-primary/60",
    quiet: "border-transparent bg-transparent text-steel hover:bg-raised hover:text-primary"
  };

  return (
    <button
      type="button"
      className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm font-semibold transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant] ?? variants.primary} ${className}`}
      {...props}>
      {children}
    </button>
  );
}

// Instrument read-out tile: small caption above a monospace value.
export function StatTile({ icon: Icon, label, value, className = "" }) {
  return (
    <div className={`flex min-w-0 items-start gap-2.5 rounded-md border border-line bg-raised px-3 py-2.5 ${className}`}>
      {Icon && <Icon size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden="true"/>}
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium text-steel">{label}</p>
        <p className="mt-0.5 truncate font-mono text-sm font-semibold tabular-nums text-ink-strong">{value}</p>
      </div>
    </div>
  );
}

export function Switch({ checked }) {
  return (
    <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors duration-150 ${checked ? "border-primary bg-primary" : "border-line bg-raised"}`}>
      <span className={`absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full shadow-sm transition-all duration-150 ${checked ? "left-[18px] bg-on-primary" : "left-0.5 bg-steel"}`}/>
    </span>
  );
}

export function ToggleRow({ checked, title, description, onChange, disabled = false }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled}
        className="flex w-full items-center justify-between gap-3 rounded-md text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50"
        onClick={() => onChange(!checked)}>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink-strong">{title}</span>
        {description && <span className="mt-0.5 block text-[11px] leading-4 text-steel">{description}</span>}
      </span>
      <Switch checked={checked}/>
    </button>
  );
}
