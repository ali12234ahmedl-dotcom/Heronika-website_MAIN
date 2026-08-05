import { useState, useEffect, useCallback } from "react";

export type AnnouncementType = "announcement" | "update" | "maintenance" | "event";

export interface Announcement {
  id: number;
  title: string;
  body: string;
  type: AnnouncementType;
  authorName: string;
  authorRole: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export function useAnnouncements() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/announcements");
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setAnnouncements(data);
      setError(null);
    } catch {
      setError("Failed to load announcements");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { announcements, loading, error, refetch: fetch_ };
}
