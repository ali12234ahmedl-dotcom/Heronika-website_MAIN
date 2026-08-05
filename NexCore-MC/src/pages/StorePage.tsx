import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Store } from "@/components/Store";
import { motion } from "framer-motion";
import { ShoppingBag } from "lucide-react";

export default function StorePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Page Header */}
      <section className="relative pt-32 pb-8 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-accent/5 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-accent/30 bg-accent/10 mb-6"
          >
            <ShoppingBag className="w-4 h-4 text-accent" />
            <span className="text-accent font-heading font-semibold uppercase tracking-wider text-sm">Server Store</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl md:text-7xl font-display font-black text-white uppercase mb-4"
          >
            Upgrade Your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
              Experience
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-muted-foreground font-heading text-xl max-w-2xl mx-auto"
          >
            Support the server and get exclusive perks. All ranks are EULA compliant and lifetime.
          </motion.p>
        </div>
      </section>

      <Store />
      <Footer />
    </div>
  );
}
