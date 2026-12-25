// Dates as a calendar file (RFC 5545) that Outlook, Google and Apple can open.
// It is made in the browser, so no date is sent anywhere.

export type CalendarDate = { id: string; on: string; title: string; detail: string };

const text = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** At most 75 bytes to a line, never cutting a character in two. */
function fold(line: string) {
  const out: string[] = [];
  let now = "", bytes = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (bytes + n > 74) { out.push(now); now = " "; bytes = 1; }
    now += c; bytes += n;
  }
  return [...out, now].join("\r\n");
}

const next = (iso: string) => new Date(Date.parse(iso) + 864e5).toISOString().slice(0, 10);
const plain = (iso: string) => iso.replace(/-/g, "");

/** All-day entries, each with a reminder a week before. The same id replaces the same entry when it is opened again. */
export function calendarFile(dates: CalendarDate[], now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Halvor//Model reviews//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    ...dates.flatMap((d) => ["BEGIN:VEVENT", `UID:${d.id}@halvor.invalid`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${plain(d.on)}`, `DTEND;VALUE=DATE:${plain(next(d.on))}`,
      `SUMMARY:${text(d.title)}`, `DESCRIPTION:${text(d.detail)}`, "TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(d.title)}`, "TRIGGER:-P7D", "END:VALARM", "END:VEVENT"]),
    "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}

export function saveCalendar(name: string, dates: CalendarDate[]) {
  const url = URL.createObjectURL(new Blob([calendarFile(dates)], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${name}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
