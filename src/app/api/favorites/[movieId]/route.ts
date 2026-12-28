import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { toggleFavorite } from "@/db/queries";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ movieId: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { movieId } = await params;
  const result = await toggleFavorite(session.user.id, movieId);
  return NextResponse.json(result);
}
