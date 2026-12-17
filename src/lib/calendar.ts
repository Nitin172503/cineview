// Parses durations like "2h 25m" or "48m" into minutes. Falls back to a
// 2-hour default (typical feature length) if the string doesn't match.
export function parseDurationMinutes(duration: string): number {
  const hourMatch = duration.match(/(\d+)\s*h/);
  const minMatch = duration.match(/(\d+)\s*m/);
  const hours = hourMatch ? parseInt(hourMatch[1], 10) : 0;
  const minutes = minMatch ? parseInt(minMatch[1], 10) : 0;
  const total = hours * 60 + minutes;
  return total > 0 ? total : 120;
}

function toIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function escapeIcsText(text: string): string {
  return text.replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
}

export interface ShowtimeCalendarEvent {
  title: string;
  date: string; // "2026-12-20"
  time: string; // "19:30"
  durationMinutes: number;
  location?: string;
  description?: string;
  uid: string;
}

// Builds a standards-compliant .ics file for a single showtime -- works as
// an "Add to calendar" download across Google/Apple/Outlook alike, unlike a
// provider-specific deep link.
export function buildIcsFile(event: ShowtimeCalendarEvent): string {
  const start = new Date(`${event.date}T${event.time}:00`);
  const end = new Date(start.getTime() + event.durationMinutes * 60_000);
  const now = new Date();

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CineView//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${event.uid}@cineview`,
    `DTSTAMP:${toIcsDate(now)}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    event.location ? `LOCATION:${escapeIcsText(event.location)}` : null,
    event.description ? `DESCRIPTION:${escapeIcsText(event.description)}` : null,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((l): l is string => l !== null);

  return lines.join("\r\n");
}

export function downloadIcsFile(filename: string, contents: string) {
  const blob = new Blob([contents], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
