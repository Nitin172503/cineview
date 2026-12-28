"use client";

import { useState } from "react";
import FavoriteButton from "@/components/FavoriteButton";

// Self-contained wrapper for a single standalone instance (e.g. the movie
// detail page), where nothing else needs to know its state.
export default function FavoriteToggle({
  movieId,
  initialFavorited,
}: {
  movieId: string;
  initialFavorited: boolean;
}) {
  const [favorited, setFavorited] = useState(initialFavorited);
  return (
    <FavoriteButton
      movieId={movieId}
      favorited={favorited}
      onToggle={(_id, next) => setFavorited(next)}
      variant="inline"
    />
  );
}
