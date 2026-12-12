"use client";

import Link from "next/link";
import { authClient } from "@/lib/auth/client";
import { isAdminEmailClientSide } from "@/lib/admin";

export default function AdminNavLink({
  className = "",
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const { data: session } = authClient.useSession();

  if (!isAdminEmailClientSide(session?.user?.email)) return null;

  return (
    <Link href="/admin" onClick={onNavigate} className={className}>
      Admin
    </Link>
  );
}
