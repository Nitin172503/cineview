import { NextRequest, NextResponse } from "next/server";
import { getBookingsNeedingReminders, markReminderSent } from "@/db/queries";
import { sendShowtimeReminderEmail } from "@/lib/email";

// Invoked on a schedule (see vercel.json) -- a public path, so it only does
// anything for a caller holding CRON_SECRET.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const due = await getBookingsNeedingReminders();
  let sent = 0;
  for (const row of due) {
    await sendShowtimeReminderEmail({
      to: row.email,
      bookingId: row.booking.id,
      customerName: row.booking.customerName,
      movieTitle: row.movieTitle,
      posterUrl: row.posterUrl ?? undefined,
      date: row.showtime.date,
      time: row.showtime.time,
      hall: row.showtime.hall,
    });
    await markReminderSent(row.booking.id);
    sent++;
  }

  return NextResponse.json({ checked: due.length, sent });
}
