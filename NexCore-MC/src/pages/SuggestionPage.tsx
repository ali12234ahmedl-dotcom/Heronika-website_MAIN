import { Sparkles } from "lucide-react";
import { SupportActionPage } from "@/pages/SupportActionPage";

export default function SuggestionPage() {
  return (
    <SupportActionPage
      storageKey="support-suggestion"
      endpoint="suggestions"
      eyebrow="Suggestions"
      title="Submit a"
      highlight="Suggestion"
      description="Use this page to send a clear suggestion for a feature, change, or event."
      accentClass="text-emerald-400"
      icon={<Sparkles className="w-4 h-4" />}
    />
  );
}