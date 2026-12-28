# CineView

Movie ticketing with a live visual preview of your seat and the view you'll actually get.

**🔗 Live demo: [scratch-2026-12-11-0bb1d0.vercel.app](https://scratch-2026-12-11-0bb1d0.vercel.app)**

## Features

- Real-time 3D seat picker with a live preview of the screen from your exact seat
- Multi-theater showtimes, concessions, and promo codes
- Loyalty points with Bronze/Silver/Gold tiers and a referral program
- Watchlist, trailers, reviews, and personalized recommendations
- Gift tickets and scannable wallet tickets (QR code)
- Admin dashboard for movies, theaters, bookings, and analytics
- Installable as a PWA, with email notifications for bookings, reminders, and waitlist alerts

## Tech stack

Next.js (App Router, Turbopack) · Tailwind CSS · Neon Postgres + Drizzle ORM · Neon Auth (Managed Better Auth) · Resend · Vercel

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the result.

## Deploy on Vercel

```bash
vercel --prod
```

See the [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
