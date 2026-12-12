import { getDb } from "../src/db";
import { movies, showtimes } from "../src/db/schema";
import { MOVIES } from "../src/lib/movies";

async function main() {
  const db = getDb();

  console.log(`Seeding ${MOVIES.length} movies...`);
  for (const movie of MOVIES) {
    await db
      .insert(movies)
      .values({
        id: movie.id,
        title: movie.title,
        genre: movie.genre,
        rating: movie.rating,
        duration: movie.duration,
        synopsis: movie.synopsis,
        gradient: movie.gradient,
        accent: movie.accent,
        posterUrl: movie.posterUrl,
      })
      .onConflictDoUpdate({
        target: movies.id,
        set: {
          title: movie.title,
          genre: movie.genre,
          rating: movie.rating,
          duration: movie.duration,
          synopsis: movie.synopsis,
          gradient: movie.gradient,
          accent: movie.accent,
          posterUrl: movie.posterUrl,
        },
      });

    for (const st of movie.showtimes) {
      await db
        .insert(showtimes)
        .values({
          id: st.id,
          movieId: movie.id,
          date: st.date,
          time: st.time,
          format: st.format,
          hall: st.hall,
        })
        // Re-running the seed refreshes the date to "today" rather than
        // silently keeping whatever day the showtime was first seeded on.
        .onConflictDoUpdate({
          target: showtimes.id,
          set: { date: st.date, time: st.time, format: st.format, hall: st.hall },
        });
    }
  }

  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
