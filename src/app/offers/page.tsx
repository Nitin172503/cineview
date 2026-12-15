import Link from "next/link";

const OFFERS = [
  {
    title: "Student Tuesdays",
    tag: "Every Tuesday",
    description: "20% off any Classic or Premium seat with a valid student ID, all day.",
    accent: "from-sky-500/20 to-sky-900/10 text-sky-300 ring-sky-500/30",
  },
  {
    title: "Family Weekend Bundle",
    tag: "Sat & Sun",
    description: "Book 4+ Classic seats for a 2D showtime and the convenience fee is on us.",
    accent: "from-amber-500/20 to-amber-900/10 text-amber-300 ring-amber-500/30",
  },
  {
    title: "IMAX First Look",
    tag: "Opening week",
    description: "Recliner seats for any movie's opening-week IMAX shows, $5 off per ticket.",
    accent: "from-violet-500/20 to-violet-900/10 text-violet-300 ring-violet-500/30",
  },
];

export const instant = false;

export default function OffersPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-rose-400">Offers</p>
      <h1 className="mt-2 text-3xl font-bold text-zinc-900 dark:text-zinc-100">Deals for your next show</h1>
      <p className="mt-2 max-w-lg text-zinc-600 dark:text-zinc-400">
        Discounts apply automatically at checkout when a showtime qualifies — no code needed.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {OFFERS.map((offer) => (
          <div
            key={offer.title}
            className={`rounded-2xl bg-gradient-to-br ${offer.accent} p-5 ring-1`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider">{offer.tag}</p>
            <h2 className="mt-1 text-lg font-bold text-zinc-50">{offer.title}</h2>
            <p className="mt-2 text-sm text-zinc-300">{offer.description}</p>
          </div>
        ))}
      </div>

      <Link
        href="/"
        className="mt-10 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400"
      >
        Browse Now Showing
      </Link>
    </div>
  );
}
