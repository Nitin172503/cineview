import { getAdminStats } from "@/db/queries";
import RevenueBarChart from "@/components/admin/RevenueBarChart";
import RevenueTrendChart from "@/components/admin/RevenueTrendChart";
import OccupancyMeterList from "@/components/admin/OccupancyMeterList";

export const instant = false;

export default async function AdminDashboardPage() {
  const stats = await getAdminStats();
  const topOccupancy = [...stats.perShowtime]
    .sort((a, b) => b.occupancyPct - a.occupancyPct)
    .slice(0, 10);

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Total bookings" value={stats.totalBookings.toString()} />
        <StatCard label="Total revenue" value={`$${stats.totalRevenue}`} />
        <StatCard label="Seats sold" value={stats.totalSeatsSold.toString()} />
        <StatCard label="Overall occupancy" value={`${stats.overallOccupancyPct}%`} />
      </div>

      {stats.revenueByDay.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Revenue trend
          </h2>
          <RevenueTrendChart data={stats.revenueByDay} />
        </section>
      )}

      {stats.topRated.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Top rated movies
          </h2>
          <div className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-100 text-xs uppercase tracking-wider text-zinc-500 dark:bg-neutral-900">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Movie</th>
                  <th className="px-4 py-2.5 font-medium">Avg rating</th>
                  <th className="px-4 py-2.5 font-medium">Reviews</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {stats.topRated.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 text-zinc-800 dark:text-zinc-200">{m.title}</td>
                    <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">
                      ★ {m.avgRating.toFixed(1)}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">
                      {m.reviewCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Sales by movie
        </h2>
        {stats.perMovie.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-600">No bookings yet.</p>
        ) : (
          <>
            <RevenueBarChart data={stats.perMovie} />
            <div className="mt-4 overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-100 text-xs uppercase tracking-wider text-zinc-500 dark:bg-neutral-900">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Movie</th>
                    <th className="px-4 py-2.5 font-medium">Bookings</th>
                    <th className="px-4 py-2.5 font-medium">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {stats.perMovie.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5 text-zinc-800 dark:text-zinc-200">{m.title}</td>
                      <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{m.bookings}</td>
                      <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">${m.revenue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Occupancy by showtime
        </h2>
        {stats.perShowtime.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-600">No showtimes yet.</p>
        ) : (
          <>
            <p className="mb-2 text-xs text-zinc-500 dark:text-zinc-500">Top 10 by occupancy</p>
            <OccupancyMeterList data={topOccupancy} />
            <div className="mt-4 overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-100 text-xs uppercase tracking-wider text-zinc-500 dark:bg-neutral-900">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Movie</th>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Time</th>
                    <th className="px-4 py-2.5 font-medium">Hall</th>
                    <th className="px-4 py-2.5 font-medium">Seats sold</th>
                    <th className="px-4 py-2.5 font-medium">Occupancy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5 dark:divide-white/5">
                  {stats.perShowtime.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 text-zinc-800 dark:text-zinc-200">{s.movieTitle}</td>
                      <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{s.date}</td>
                      <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">
                        {s.time} · {s.format}
                      </td>
                      <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{s.hall}</td>
                      <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{s.seatsSold}</td>
                      <td className="px-4 py-2.5 text-zinc-500 dark:text-zinc-400">{s.occupancyPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-black/10 bg-zinc-100 p-5 dark:border-white/10 dark:bg-neutral-900">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-zinc-900 dark:text-white">{value}</p>
    </div>
  );
}
