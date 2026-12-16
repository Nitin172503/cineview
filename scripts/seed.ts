import { getDb } from "../src/db";
import { movies, showtimes, theaters } from "../src/db/schema";
import { MOVIES } from "../src/lib/movies";
import { THEATERS } from "../src/lib/theaters";

async function main() {
  const db = getDb();

  console.log(`Seeding ${THEATERS.length} theaters...`);
  for (const theater of THEATERS) {
    await db
      .insert(theaters)
      .values(theater)
      .onConflictDoUpdate({ target: theaters.id, set: theater });
  }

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
        trailerKey: movie.trailerKey,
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
          trailerKey: movie.trailerKey,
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
          theaterId: st.theaterId,
        })
        // Re-running the seed refreshes the date to "today" rather than
        // silently keeping whatever day the showtime was first seeded on.
        .onConflictDoUpdate({
          target: showtimes.id,
          set: {
            date: st.date,
            time: st.time,
            format: st.format,
            hall: st.hall,
            theaterId: st.theaterId,
          },
        });
    }
  }

  console.log("Seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
