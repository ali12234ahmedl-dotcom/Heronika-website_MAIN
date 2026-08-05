import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, HelpCircle, Search } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface FaqItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  displayOrder: number;
}

const LOCAL_FAQS: FaqItem[] = [
  { id: 1, question: "How do I receive my rank after purchasing?", answer: "Your rank is applied automatically within a few minutes of payment confirmation. Join the server and it will be active. If you don't receive it within 10 minutes, contact our support on Discord.", category: "Purchases", displayOrder: 1 },
  { id: 2, question: "Are ranks permanent?", answer: "Yes! All ranks are a one-time purchase and last forever. They won't disappear between seasons unless stated otherwise.", category: "Purchases", displayOrder: 2 },
  { id: 3, question: "What currency are prices in?", answer: "All prices are in USD ($). Payment methods include card and PayPal.", category: "Purchases", displayOrder: 3 },
  { id: 4, question: "Can I upgrade my rank later?", answer: "Yes, upgrades are available at a discounted price. Contact a staff member on our Discord server for upgrade pricing.", category: "Purchases", displayOrder: 4 },
  { id: 5, question: "Do coins carry over between seasons?", answer: "Coins are tied to your account and persist across seasons unless a full economy reset is announced with advance notice.", category: "General", displayOrder: 5 },
  { id: 6, question: "How do I report a bug or player?", answer: "Please open a ticket on our Discord server or use the /report command in-game. Our staff team reviews all reports within 24 hours.", category: "General", displayOrder: 6 },
];

export default function FaqPage() {
  const [items, setItems] = useState<FaqItem[]>(LOCAL_FAQS);
  const [open, setOpen] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");

  useEffect(() => {
    fetch(`${BASE}/api/faq`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => { if (Array.isArray(data) && data.length > 0) setItems(data); })
      .catch(() => {});
  }, []);

  const categories = ["All", ...Array.from(new Set(items.map(i => i.category).filter(Boolean)))];

  const filtered = items.filter(i => {
    const matchCat = activeCategory === "All" || i.category === activeCategory;
    const q = search.toLowerCase();
    const matchSearch = !q || i.question.toLowerCase().includes(q) || i.answer.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-1 pt-24 pb-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-14"
          >
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 mb-6">
              <HelpCircle className="w-8 h-8 text-primary" />
            </div>
            <h1 className="font-display font-black text-white text-4xl sm:text-5xl uppercase tracking-wider mb-3">
              Frequently Asked <span className="text-primary">Questions</span>
            </h1>
            <p className="text-muted-foreground font-sans max-w-md mx-auto leading-relaxed">
              Find answers to the most common questions about our server, store, and community.
            </p>
          </motion.div>

          {/* Search */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="relative mb-6"
          >
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="w-full bg-card border border-border/50 rounded-2xl pl-11 pr-4 py-3.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 transition-colors placeholder:text-muted-foreground/50"
            />
          </motion.div>

          {/* Category filters */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="flex flex-wrap gap-2 mb-8"
          >
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-heading font-bold uppercase tracking-wider border transition-all ${
                  activeCategory === cat
                    ? "bg-primary/20 border-primary/50 text-primary"
                    : "border-border/50 text-muted-foreground hover:text-white hover:border-white/30"
                }`}
              >
                {cat}
              </button>
            ))}
          </motion.div>

          {/* FAQ List */}
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground font-sans">
                No questions found matching your search.
              </div>
            ) : (
              filtered.map((item, i) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="bg-card border border-border/50 rounded-2xl overflow-hidden hover:border-border/70 transition-colors"
                >
                  <button
                    onClick={() => setOpen(open === item.id ? null : item.id)}
                    className="w-full flex items-center justify-between gap-4 p-5 text-left"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-6 h-6 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center shrink-0 mt-0.5">
                        <span className="text-primary font-display font-black text-xs">Q</span>
                      </div>
                      <span className="font-heading font-bold text-white text-sm leading-snug">{item.question}</span>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-300 ${open === item.id ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence>
                    {open === item.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 pb-5 flex gap-3">
                          <div className="w-6 h-6 rounded-lg bg-accent/15 border border-accent/25 flex items-center justify-center shrink-0 mt-0.5">
                            <span className="text-accent font-display font-black text-xs">A</span>
                          </div>
                          <p className="text-muted-foreground font-sans text-sm leading-relaxed">{item.answer}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
