import { ShieldAlert } from "lucide-react";
import { SupportActionPage } from "@/pages/SupportActionPage";

export default function MuteAppealPage() {
  return (
    <SupportActionPage
      storageKey="support-mute"
      endpoint="mute-appeals"
      eyebrow="Mute Appeals"
      title="Submit a"
      highlight="Request"
      description="Use this page to send the same request details staff need for any punishment review."
      accentClass="text-amber-400"
      icon={<ShieldAlert className="w-4 h-4" />}
    />
  );
}