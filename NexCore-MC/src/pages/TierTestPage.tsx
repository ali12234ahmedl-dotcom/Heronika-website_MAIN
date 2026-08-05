import { useEffect } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function TierTestPage() {
  useEffect(() => {
    window.location.assign(`${BASE}/tier-test/`);
  }, []);

  return null;
}