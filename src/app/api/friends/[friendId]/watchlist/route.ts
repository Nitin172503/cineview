import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { listFriendIds, listFavoriteMovies } from "@/db/queries";

// A friend's watchlist is only visible once the connection is mutually
// accepted -- checked fresh on every request rather than trusted from the
// client, since friendships can be removed at any time.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ friendId: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { friendId } = await params;
  const friendIds = await listFriendIds(session.user.id);
  if (!friendIds.includes(friendId)) {
    return NextResponse.json({ error: "Not friends" }, { status: 403 });
  }
  const movies = await listFavoriteMovies(friendId);
  return NextResponse.json({ movies });
}
