"use client";

// Shown in place of the inventory while the password is one that somebody else
// chose: an account made for you, or a reset by whoever runs the server.

import { QuickForm } from "@/components/models/forms";
import { api } from "@/lib/api";
import { MIN_PASSWORD } from "@/lib/offline";

export function OwnPassword({ message, onDone }: { message: string; onDone: () => void }) {
  return (
    <section className="mi-card" style={{ maxWidth: 820 }}>
      <h2 className="mi-h2">Choose your own password</h2>
      <p className="mi-text" style={{ marginTop: 8 }}>{message.replace(/\s*\(Error ID:[^)]*\)\s*$/, "")} The history shows who did what, so only you should know it.</p>
      <QuickForm submit="Save my password" fields={[
        { key: "now", label: "The password you were given", type: "password", required: true, wide: true },
        { key: "next", label: "Your own password", type: "password", newPassword: true, required: true, hint: `At least ${MIN_PASSWORD} characters. A few words that do not belong together are easy to remember.` },
        { key: "again", label: "Your own password again", type: "password", newPassword: true, required: true },
      ]} onSubmit={async (b) => {
        if (b.next !== b.again) throw new Error("The two new passwords are not the same.");
        await api.settings.changePassword(b.now, b.next);
        onDone();
      }} />
    </section>
  );
}
