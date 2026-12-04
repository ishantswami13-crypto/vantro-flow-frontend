import { iconFor, STATUS_LABEL, type App } from "@/lib/registry/apps";

// One app as a small porcelain tile: the vendor's mark in its brand colour when
// a licensed mark exists, otherwise the name typeset. Never a redrawn logo.
export function AppMark({ app, size = 44 }: { app: App; size?: number }) {
  const icon = iconFor(app);
  return (
    <span className="mf-mark" style={{ width: size, height: size }} aria-hidden="true">
      {icon ? (
        <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5}><path d={icon.path} fill={icon.hex} /></svg>
      ) : (
        <span className="mf-mark-t">{app.name.replace(/^Microsoft /, "").slice(0, 2)}</span>
      )}
    </span>
  );
}

export function AppChip({ app }: { app: App }) {
  return (
    <li className={`mf-chip s-${app.status}`}>
      <AppMark app={app} size={36} />
      <span className="mf-chip-n">{app.name}</span>
      <span className="mf-chip-s">{STATUS_LABEL[app.status]}</span>
    </li>
  );
}
