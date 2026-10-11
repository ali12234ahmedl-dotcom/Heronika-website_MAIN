import { Flag } from "lucide-react";
import { SupportActionPage } from "@/pages/SupportActionPage";

export default function ReportPlayerPage() {
  return (
    <SupportActionPage
      storageKey="support-report"
      endpoint="reports"
      eyebrow="Reports"
      title="Submit a"
      highlight="Report"
      description="Use this page to collect the details staff need to review a player report."
      extraFields={[
        {
          id: "reportedPlayer",
          label: "Player you are reporting",
          type: "text",
          placeholder: "Their Minecraft username",
          required: true,
          active: true,
        },
      ]}
      accentClass="text-blue-400"
      icon={<Flag className="w-4 h-4" />}
    />
  );
}