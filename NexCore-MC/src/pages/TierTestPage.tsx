import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function TierTestPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <div className="flex-1 w-full" style={{ height: "calc(100vh - 88px)", minHeight: "600px" }}>
        <iframe
          src={`${BASE}/tier-test/`}
          title="HERONIKA Tier Tests"
          className="w-full h-full border-0"
          style={{ background: "#0b1120" }}
        />
      </div>
      <Footer />
    </div>
  );
}
