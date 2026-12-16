import { Resend } from "resend";

let _resend: Resend | null = null;
function getResend() {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY);
  return _resend;
}

export async function sendBookingConfirmationEmail(params: {
  to: string;
  bookingId: string;
  customerName: string;
  movieTitle: string;
  date: string;
  time: string;
  format: string;
  hall: string;
  seatIds: string[];
  totalPrice: number;
  concessions?: { name: string; quantity: number }[];
}) {
  if (!process.env.RESEND_API_KEY) return;

  const seatList = params.seatIds.join(", ");
  const concessionsRow =
    params.concessions && params.concessions.length > 0
      ? `<tr>
          <td style="padding: 8px 0; color: #666;">Concessions</td>
          <td style="padding: 8px 0; text-align: right;">${escapeHtml(
            params.concessions.map((c) => `${c.quantity}× ${c.name}`).join(", "),
          )}</td>
        </tr>`
      : "";

  try {
    await getResend().emails.send({
      from: "CineView <onboarding@resend.dev>",
      to: params.to,
      subject: `Your tickets for ${params.movieTitle}`,
      html: `
        <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; color: #191919;">
          <h1 style="font-size: 20px; margin-bottom: 4px;">You're all set, ${escapeHtml(params.customerName)}!</h1>
          <p style="color: #666; margin-top: 0;">Booking ${escapeHtml(params.bookingId)}</p>
          <h2 style="font-size: 18px; margin-bottom: 4px;">${escapeHtml(params.movieTitle)}</h2>
          <p style="color: #666; margin: 0 0 16px;">${escapeHtml(params.date)} · ${escapeHtml(params.time)} · ${escapeHtml(params.format)} · ${escapeHtml(params.hall)}</p>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 8px 0; color: #666;">Seats</td>
              <td style="padding: 8px 0; text-align: right;">${escapeHtml(seatList)}</td>
            </tr>
            ${concessionsRow}
            <tr>
              <td style="padding: 8px 0; color: #666; border-top: 1px solid #e7e7e7;">Total paid</td>
              <td style="padding: 8px 0; text-align: right; border-top: 1px solid #e7e7e7; font-weight: 600;">$${params.totalPrice}</td>
            </tr>
          </table>
          <p style="color: #666; font-size: 13px; margin-top: 24px;">See your full booking anytime under My Bookings.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send booking confirmation email", err);
  }
}

export async function sendShowtimeReminderEmail(params: {
  to: string;
  bookingId: string;
  customerName: string;
  movieTitle: string;
  date: string;
  time: string;
  hall: string;
}) {
  if (!process.env.RESEND_API_KEY) return;

  try {
    await getResend().emails.send({
      from: "CineView <onboarding@resend.dev>",
      to: params.to,
      subject: `Starting soon: ${params.movieTitle}`,
      html: `
        <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; color: #191919;">
          <h1 style="font-size: 20px; margin-bottom: 4px;">See you soon, ${escapeHtml(params.customerName)}!</h1>
          <p style="color: #666; margin-top: 0;">Booking ${escapeHtml(params.bookingId)}</p>
          <h2 style="font-size: 18px; margin-bottom: 4px;">${escapeHtml(params.movieTitle)}</h2>
          <p style="color: #666; margin: 0;">${escapeHtml(params.date)} · ${escapeHtml(params.time)} · ${escapeHtml(params.hall)}</p>
          <p style="color: #666; font-size: 13px; margin-top: 24px;">Your showtime is coming up soon — see your full booking under My Bookings.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send showtime reminder email", err);
  }
}

export async function sendWaitlistAvailableEmail(params: {
  to: string;
  movieTitle: string;
  date: string;
  time: string;
  showtimeId: string;
}) {
  if (!process.env.RESEND_API_KEY) return;

  try {
    await getResend().emails.send({
      from: "CineView <onboarding@resend.dev>",
      to: params.to,
      subject: `A seat opened up: ${params.movieTitle}`,
      html: `
        <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; color: #191919;">
          <h1 style="font-size: 20px; margin-bottom: 4px;">Good news!</h1>
          <h2 style="font-size: 18px; margin-bottom: 4px;">${escapeHtml(params.movieTitle)}</h2>
          <p style="color: #666; margin: 0 0 16px;">${escapeHtml(params.date)} · ${escapeHtml(params.time)}</p>
          <p style="color: #666; font-size: 14px;">A seat just opened up for the showtime you were waiting on. Seats go fast, so grab it before it's gone again.</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send waitlist availability email", err);
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
