import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import {
  getUserIdByEmail,
  getUserInfo,
  sendFriendRequest,
  respondToFriendRequest,
  removeFriend,
  listFriendIds,
  listPendingFriendRequests,
  listSentFriendRequests,
  AlreadyFriendsOrPendingError,
  createNotification,
} from "@/db/queries";
import { sendPushToUser } from "@/lib/push";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [friendIds, incoming, outgoing] = await Promise.all([
    listFriendIds(session.user.id),
    listPendingFriendRequests(session.user.id),
    listSentFriendRequests(session.user.id),
  ]);

  const [friends, incomingWithInfo, outgoingWithInfo] = await Promise.all([
    Promise.all(
      friendIds.map(async (id) => ({ userId: id, info: await getUserInfo(id) })),
    ),
    Promise.all(
      incoming.map(async (r) => ({
        userId: r.requesterId,
        createdAt: r.createdAt,
        info: await getUserInfo(r.requesterId),
      })),
    ),
    Promise.all(
      outgoing.map(async (r) => ({
        userId: r.addresseeId,
        createdAt: r.createdAt,
        info: await getUserInfo(r.addresseeId),
      })),
    ),
  ]);

  return NextResponse.json({
    friends: friends.filter((f) => f.info),
    incoming: incomingWithInfo.filter((f) => f.info),
    outgoing: outgoingWithInfo.filter((f) => f.info),
  });
}

export async function POST(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const email: unknown = body?.email;
  if (typeof email !== "string" || !email.trim()) {
    return NextResponse.json({ error: "Enter an email address" }, { status: 400 });
  }

  const targetId = await getUserIdByEmail(email);
  if (!targetId) {
    return NextResponse.json(
      { error: "No CineView account with that email" },
      { status: 404 },
    );
  }
  if (targetId === session.user.id) {
    return NextResponse.json({ error: "That's your own email" }, { status: 400 });
  }

  try {
    await sendFriendRequest(session.user.id, targetId);
  } catch (err) {
    if (err instanceof AlreadyFriendsOrPendingError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }

  void createNotification({
    userId: targetId,
    type: "friend_request",
    title: "New friend request",
    body: `${session.user.name ?? "Someone"} wants to connect on CineView.`,
    link: "/friends",
  });
  void sendPushToUser(targetId, {
    title: "New friend request 👋",
    body: `${session.user.name ?? "Someone"} wants to connect on CineView.`,
    url: "/friends",
  });

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const requesterId: unknown = body?.requesterId;
  const accept = Boolean(body?.accept);
  if (typeof requesterId !== "string") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  await respondToFriendRequest(requesterId, session.user.id, accept);

  if (accept) {
    void createNotification({
      userId: requesterId,
      type: "friend_accepted",
      title: "Friend request accepted",
      body: `${session.user.name ?? "Someone"} accepted your friend request.`,
      link: "/friends",
    });
    void sendPushToUser(requesterId, {
      title: "Friend request accepted 🎉",
      body: `${session.user.name ?? "Someone"} accepted your friend request.`,
      url: "/friends",
    });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const friendId: unknown = body?.friendId;
  if (typeof friendId !== "string") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  await removeFriend(session.user.id, friendId);
  return NextResponse.json({ ok: true });
}
