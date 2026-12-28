"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth/client";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

const TYPE_ICON: Record<string, string> = {
  waitlist: "🎟️",
  referral: "🎉",
  tier_upgrade: "⭐",
  booking: "🎬",
};

export default function NotificationBell() {
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);

  function load() {
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (body) {
          setNotifications(body.notifications);
          setUnreadCount(body.unreadCount);
        }
      });
  }

  useEffect(() => {
    if (!session?.user) return;
    load();
    // Light polling so a new waitlist/referral event shows up without a
    // full page reload -- cheap given this is a single small GET.
    const interval = setInterval(load, 60_000);
    return () => clearInterval(interval);
  }, [session]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleOpen() {
    setOpen((v) => !v);
  }

  async function handleNotificationClick(n: Notification) {
    if (!n.readAt) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
      fetch(`/api/notifications/${n.id}`, { method: "POST" }).catch(() => {});
    }
    setOpen(false);
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })));
    setUnreadCount(0);
    fetch("/api/notifications", { method: "POST" }).catch(() => {});
  }

  if (!session?.user) return null;

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={handleOpen}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative flex h-8 w-8 items-center justify-center rounded-md border border-black/10 text-zinc-600 hover:border-black/30 hover:text-zinc-900 dark:border-white/10 dark:text-zinc-300 dark:hover:border-white/30 dark:hover:text-white"
      >
        <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4">
          <path
            d="M5 8a5 5 0 0110 0c0 3.5 1.2 4.5 1.2 4.5H3.8S5 11.5 5 8z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M8.5 15a1.5 1.5 0 003 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-50 w-80 overflow-hidden rounded-lg border border-black/10 bg-white shadow-xl dark:border-white/10 dark:bg-neutral-900"
        >
          <div className="flex items-center justify-between border-b border-black/5 px-4 py-2.5 dark:border-white/5">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Notifications</p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs text-zinc-500 underline hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-zinc-500">
                Nothing here yet.
              </p>
            ) : (
              notifications.map((n) => {
                const content = (
                  <div
                    className={`flex gap-2.5 px-4 py-3 text-sm hover:bg-black/5 dark:hover:bg-white/5 ${
                      !n.readAt ? "bg-rose-500/5" : ""
                    }`}
                  >
                    <span className="shrink-0">{TYPE_ICON[n.type] ?? "🔔"}</span>
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{n.title}</p>
                      <p className="mt-0.5 text-xs text-zinc-500">{n.body}</p>
                    </div>
                  </div>
                );
                return n.link ? (
                  <Link key={n.id} href={n.link} onClick={() => handleNotificationClick(n)}>
                    {content}
                  </Link>
                ) : (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleNotificationClick(n)}
                    className="w-full text-left"
                  >
                    {content}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
