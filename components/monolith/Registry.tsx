import { AppMark } from "./AppMark";
import { StatusPill } from "./Shell";
import { RegistryFilter } from "./RegistryFilter";
import { STATUS_LABEL, type AppCategory } from "@/lib/registry/apps";

// The app registry on /integrations, rendered on the server in full (every app
// is in the HTML for search engines and visitors without JavaScript). The
// small client filter only hides rows, so the brand marks never ship as JS.
export function Registry({ categories }: { categories: AppCategory[] }) {
  const total = categories.reduce((n, c) => n + c.apps.length, 0);
  return (
    <div className="mf-reg">
      <nav className="mf-reg-side" aria-label="Categories">
        <p className="mf-mono mf-k" style={{ marginBottom: 10 }}>Categories</p>
        {categories.map((c) => <a key={c.id} href={`#${c.id}`}><span>{c.name}</span><span>{c.apps.length}</span></a>)}
      </nav>
      <RegistryFilter total={total}>
        {categories.map((c) => (
          <section key={c.id} id={c.id} className="mf-cat" aria-labelledby={`${c.id}-h`} data-cat>
            <div className="mf-cat-h"><h2 id={`${c.id}-h`}>{c.name}</h2><p>{c.about}</p></div>
            <ul className="mf-rows">
              {c.apps.map((a) => (
                <li key={a.id} className="mf-row" data-app={`${a.name} ${a.maker ?? ""} ${c.name}`.toLowerCase()} data-status={a.status}>
                  <AppMark app={a} size={40} />
                  <p className="mf-row-n">{a.name}{a.maker && <small>{a.maker}</small>}</p>
                  <p className="mf-row-v">
                    <b>{a.access ?? a.via}</b>
                    {a.access ? a.via : a.today ?? null}
                  </p>
                  <StatusPill status={a.status}>{STATUS_LABEL[a.status]}</StatusPill>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </RegistryFilter>
    </div>
  );
}
