import { MessageSquareText } from "lucide-react";
import { SupportActionPage } from "@/pages/SupportActionPage";

export default function FeedbackPage() {
  return (
    <SupportActionPage
      storageKey="support-feedback"
      endpoint="feedback"
      eyebrow="Feedback"
      title="Submit"
      highlight="Feedback"
      description="Use this page to tell us what is working, what is not, and what needs attention."
      accentClass="text-violet-400"
      icon={<MessageSquareText className="w-4 h-4" />}
    />
  );
}