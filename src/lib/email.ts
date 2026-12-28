import { Resend } from "resend";
import { getSiteUrl } from "@/lib/site";

let _resend: Resend | null = null;
function getResend() {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY);
  return _resend;
}

// Shared branded shell for every transactional email -- a table-based
// layout (not flex/grid) so it renders consistently in Outlook as well as
// Gmail/Apple Mail. `bgcolor` attributes are kept alongside CSS as a
// fallback for clients that strip gradients/background-image.
function wrapEmail(params: { preheader: string; bodyHtml: string }): string {
  return `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body style="margin: 0; padding: 0; background-color: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <span style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${escapeHtml(params.preheader)}</span>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f5; padding: 32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 480px; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
            <tr>
              <td bgcolor="#f43f5e" style="background-image: linear-gradient(135deg, #f43f5e, #fbbf24); background-color: #f43f5e; padding: 24px 28px;">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="width: 32px; height: 32px; background-color: rgba(0,0,0,0.25); border-radius: 8px; text-align: center; vertical-align: middle; font-size: 14px; font-weight: 900; color: #ffffff;">
                      CV
                    </td>
                    <td style="padding-left: 10px; font-size: 18px; font-weight: 700; color: #ffffff;">
                      CineView
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding: 28px;">
                ${params.bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding: 18px 28px; border-top: 1px solid #ececec; font-size: 12px; color: #9a9a9a;">
                CineView — book your seat, see the show.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function seatPills(seatIds: string[]): string {
  return seatIds
    .map(
      (id) =>
        `<span style="display: inline-block; margin: 0 6px 6px 0; padding: 5px 10px; background-color: #fef2f2; color: #e11d48; border-radius: 6px; font-size: 13px; font-weight: 700;">${escapeHtml(id)}</span>`,
    )
    .join("");
}

function ctaButton(href: string, label: string): string {
  return `<a href="${href}" style="display: inline-block; margin-top: 4px; padding: 12px 22px; background-color: #f43f5e; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 700; font-size: 14px;">${escapeHtml(label)}</a>`;
}

function detailRow(label: string, value: string, bold = false): string {
  return `<tr>
    <td style="padding: 6px 0; color: #71717a; font-size: 13px;">${escapeHtml(label)}</td>
    <td style="padding: 6px 0; text-align: right; font-size: 13px; ${bold ? "font-weight: 700; color: #18181b;" : "color: #3f3f46;"}">${value}</td>
  </tr>`;
}

// The movie-details card used by the confirmation, reminder, and gift
// emails -- a poster thumbnail beside the text when one is available, a
// table layout (not flex) so Outlook renders the two columns correctly.
function posterCard(posterUrl: string | undefined, innerHtml: string): string {
  // Routed through our own site's image optimizer instead of hotlinking
  // TMDB directly -- some email image proxies (Gmail's included) fetch
  // remote images from different IPs/user agents than a normal browser,
  // and a third-party CDN's hotlink policy toward those isn't something
  // we control. Serving it from our own domain avoids that entirely.
  const posterCell = posterUrl
    ? `<td style="width: 64px; vertical-align: top; padding-right: 14px;">
        <img src="${getSiteUrl()}/_next/image?url=${encodeURIComponent(posterUrl)}&w=128&q=75" width="64" height="96" alt="" style="width: 64px; height: 96px; object-fit: cover; border-radius: 8px; display: block;" />
      </td>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #fafafa; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
    <tr>
      ${posterCell}
      <td style="vertical-align: top;">${innerHtml}</td>
    </tr>
  </table>`;
}

export async function sendBookingConfirmationEmail(params: {
  to: string;
  bookingId: string;
  customerName: string;
  movieTitle: string;
  posterUrl?: string;
  date: string;
  time: string;
  format: string;
  hall: string;
  seatIds: string[];
  totalPrice: number;
  concessions?: { name: string; quantity: number }[];
}) {
  if (!process.env.RESEND_API_KEY) return;

  const concessionsRow =
    params.concessions && params.concessions.length > 0
      ? detailRow(
          "Concessions",
          escapeHtml(params.concessions.map((c) => `${c.quantity}× ${c.name}`).join(", ")),
        )
      : "";
  const ticketLink = `${getSiteUrl()}/ticket/${params.bookingId}`;

  const cardInner = `
    <h2 style="margin: 0 0 4px; font-size: 18px; color: #18181b;">${escapeHtml(params.movieTitle)}</h2>
    <p style="margin: 0 0 14px; font-size: 13px; color: #71717a;">${escapeHtml(params.date)} · ${escapeHtml(params.time)} · ${escapeHtml(params.format)} · ${escapeHtml(params.hall)}</p>
    <p style="margin: 0 0 14px;">${seatPills(params.seatIds)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top: 1px dashed #d4d4d8; padding-top: 8px;">
      ${concessionsRow}
      ${detailRow("Total paid", `$${params.totalPrice}`, true)}
    </table>
  `;

  const bodyHtml = `
    <p style="margin: 0 0 2px; font-size: 12px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #f43f5e;">Booking confirmed</p>
    <h1 style="margin: 0 0 4px; font-size: 22px; color: #18181b;">You're all set, ${escapeHtml(params.customerName)}!</h1>
    <p style="margin: 0 0 20px; font-size: 13px; color: #9a9a9a;">${escapeHtml(params.bookingId)}</p>

    ${posterCard(params.posterUrl, cardInner)}

    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td>
      ${ctaButton(ticketLink, "🎟️ View wallet ticket")}
    </td></tr></table>
    <p style="margin: 16px 0 0; font-size: 12px; color: #a1a1aa;">See your full booking anytime under My Bookings.</p>
  `;

  try {
    await getResend().emails.send({
      from: "CineView <onboarding@resend.dev>",
      to: params.to,
      subject: `Your tickets for ${params.movieTitle}`,
      html: wrapEmail({ preheader: `Booking confirmed — ${params.movieTitle}, ${params.date} · ${params.time}`, bodyHtml }),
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
  posterUrl?: string;
  date: string;
  time: string;
  hall: string;
}) {
  if (!process.env.RESEND_API_KEY) return;

  const ticketLink = `${getSiteUrl()}/ticket/${params.bookingId}`;
  const cardInner = `
    <h2 style="margin: 0 0 4px; font-size: 18px; color: #18181b;">${escapeHtml(params.movieTitle)}</h2>
    <p style="margin: 0; font-size: 13px; color: #71717a;">${escapeHtml(params.date)} · ${escapeHtml(params.time)} · ${escapeHtml(params.hall)}</p>
  `;
  const bodyHtml = `
    <p style="margin: 0 0 2px; font-size: 12px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #f43f5e;">Starting soon</p>
    <h1 style="margin: 0 0 4px; font-size: 22px; color: #18181b;">See you soon, ${escapeHtml(params.customerName)}!</h1>
    <p style="margin: 0 0 20px; font-size: 13px; color: #9a9a9a;">${escapeHtml(params.bookingId)}</p>

    ${posterCard(params.posterUrl, cardInner)}

    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td>
      ${ctaButton(ticketLink, "🎟️ View wallet ticket")}
    </td></tr></table>
    <p style="margin: 16px 0 0; font-size: 12px; color: #a1a1aa;">Your showtime is coming up soon — grab your seat number before you head out.</p>
  `;

  try {
    await getResend().emails.send({
      from: "CineView <onboarding@resend.dev>",
      to: params.to,
      subject: `Starting soon: ${params.movieTitle}`,
      html: wrapEmail({ preheader: `${params.movieTitle} starts soon — ${params.date} · ${params.time}`, bodyHtml }),
    });
  } catch (err) {
    console.error("Failed to send showtime reminder email", err);
  }
}

export async function sendWaitlistAvailableEmail(params: {
  to: string;
  movieTitle: string;
  posterUrl?: string;
  date: string;
  time: string;
  showtimeId: string;
}) {
  if (!process.env.RESEND_API_KEY) return;

  const link = `${getSiteUrl()}/`;
  const cardInner = `
    <h2 style="margin: 0 0 4px; font-size: 18px; color: #18181b;">${escapeHtml(params.movieTitle)}</h2>
    <p style="margin: 0; font-size: 13px; color: #71717a;">${escapeHtml(params.date)} · ${escapeHtml(params.time)}</p>
  `;
  const bodyHtml = `
    <p style="margin: 0 0 2px; font-size: 12px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #f43f5e;">Good news</p>
    <h1 style="margin: 0 0 20px; font-size: 22px; color: #18181b;">A seat just opened up!</h1>

    ${posterCard(params.posterUrl, cardInner)}

    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td>
      ${ctaButton(link, "Book it now")}
    </td></tr></table>
    <p style="margin: 16px 0 0; font-size: 12px; color: #a1a1aa;">Seats go fast — grab it before it's gone again.</p>
  `;

  try {
    await getResend().emails.send({
      from: "CineView <onboarding@resend.dev>",
      to: params.to,
      subject: `A seat opened up: ${params.movieTitle}`,
      html: wrapEmail({ preheader: `A seat opened up for ${params.movieTitle}`, bodyHtml }),
    });
  } catch (err) {
    console.error("Failed to send waitlist availability email", err);
  }
}

export async function sendGiftTicketEmail(params: {
  to: string;
  recipientName: string;
  senderName: string;
  message?: string;
  movieTitle: string;
  posterUrl?: string;
  date: string;
  time: string;
  bookingId: string;
}) {
  if (!process.env.RESEND_API_KEY) return;

  const link = `${getSiteUrl()}/gift/${params.bookingId}`;
  const messageBlock = params.message
    ? `<p style="margin: 14px 0 0; padding: 12px 14px; background-color: #ffffff; border-left: 3px solid #f43f5e; border-radius: 6px; font-size: 13px; font-style: italic; color: #52525b;">“${escapeHtml(params.message)}”</p>`
    : "";
  const cardInner = `
    <h2 style="margin: 0 0 4px; font-size: 18px; color: #18181b;">${escapeHtml(params.movieTitle)}</h2>
    <p style="margin: 0; font-size: 13px; color: #71717a;">${escapeHtml(params.date)} · ${escapeHtml(params.time)}</p>
    ${messageBlock}
  `;

  const bodyHtml = `
    <p style="margin: 0 0 2px; font-size: 12px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #f43f5e;">🎁 You've got a gift</p>
    <h1 style="margin: 0 0 4px; font-size: 22px; color: #18181b;">You've got tickets, ${escapeHtml(params.recipientName)}!</h1>
    <p style="margin: 0 0 20px; font-size: 13px; color: #71717a;">${escapeHtml(params.senderName)} sent you tickets to see:</p>

    ${posterCard(params.posterUrl, cardInner)}

    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top: 4px;"><tr><td>
      ${ctaButton(link, "View your tickets")}
    </td></tr></table>
    <p style="margin: 16px 0 0; font-size: 12px; color: #a1a1aa;">No account needed — just open the link above on the day of the show.</p>
  `;

  try {
    await getResend().emails.send({
      from: "CineView <onboarding@resend.dev>",
      to: params.to,
      subject: `${params.senderName} sent you movie tickets!`,
      html: wrapEmail({ preheader: `${params.senderName} sent you tickets to ${params.movieTitle}`, bodyHtml }),
    });
  } catch (err) {
    console.error("Failed to send gift ticket email", err);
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
