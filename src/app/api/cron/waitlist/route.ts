import { NextRequest, NextResponse } from "next/server";
import { getWaitlistNotifications, markWaitlistNotified, createNotification } from "@/db/queries";
import { sendWaitlistAvailableEmail } from "@/lib/email";
import { sendPushToUser } from "@/lib/push";

// Invoked on a schedule (see vercel.json) -- a public path, so it only does
// anything for a caller holding CRON_SECRET.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const due = await getWaitlistNotifications();
  let sent = 0;
  for (const row of due) {
    await sendWaitlistAvailableEmail({
      to: row.email,
      movieTitle: row.movieTitle,
      posterUrl: row.posterUrl ?? undefined,
      date: row.showtime.date,
      time: row.showtime.time,
      showtimeId: row.showtimeId,
    });
    await createNotification({
      userId: row.userId,
      type: "waitlist",
      title: "A seat opened up",
      body: `${row.movieTitle} (${row.showtime.date} · ${row.showtime.time}) has availability again.`,
      link: `/movie/${row.showtime.movieId}`,
    });
    await sendPushToUser(row.userId, {
      title: "A seat just opened up 🎟️",
      body: `${row.movieTitle} — ${row.showtime.date} · ${row.showtime.time}`,
      url: `/movie/${row.showtime.movieId}`,
    });
    await markWaitlistNotified(row.showtimeId, row.userId);
    sent++;
  }

  return NextResponse.json({ checked: due.length, sent });
}
