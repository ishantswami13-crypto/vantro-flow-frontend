// What Starlane does with a connected app, in two words: "Read-only",
// "Receive-only", "Posts only"... From the backend's accessMode, which is set
// only for connectors that work on this server. Coming-soon apps show nothing
// here (the catalog marks them "Coming soon" instead).

import type { Connector, ConnectorAccessMode } from "@/lib/api";

const LABEL: Record<ConnectorAccessMode, { text: string; title: string }> = {
  read_only: { text: "Read-only", title: "Starlane only reads from this app. It never creates, changes or deletes anything there." },
  receive_only: { text: "Receive-only", title: "Starlane only receives what this app sends. It sends nothing back." },
  post_only: { text: "Posts only", title: "Starlane only posts messages you set up. It cannot read anything there." },
  upload: { text: "Upload", title: "Only the files you upload are read." },
  read_and_send_approved: { text: "Reads; sends on approval", title: "Starlane reads new mail and sends only the emails you approve, one by one." },
  calls_you_configure: { text: "Your calls only", title: "Starlane calls only the address and steps you set up." },
  public_data: { text: "Public data", title: "A public feed. Nothing about your company is sent." },
};

export default function AccessBadge({ c }: { c: Pick<Connector, "accessMode" | "availability"> }) {
  if (c.availability !== "available" || !c.accessMode) return null;
  const l = LABEL[c.accessMode];
  // "Upload" and "Public data" already say themselves through the row's action and section.
  if (!l || c.accessMode === "upload" || c.accessMode === "public_data") return null;
  return (
    <span title={l.title} style={{ fontSize: 10.5, color: "#43433F", border: "1px solid #EBEAE6", borderRadius: 999, padding: "1px 7px", whiteSpace: "nowrap", fontWeight: 500 }}>
      {l.text}
    </span>
  );
}
