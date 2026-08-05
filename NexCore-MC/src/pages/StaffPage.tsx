import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Staff } from "@/components/Staff";
import { motion } from "framer-motion";
import { Shield, Lock } from "lucide-react";

export default function StaffPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Page Header */}
      <section className="relative pt-32 pb-8 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-6"
          >
            <Shield className="w-4 h-4 text-primary" />
            <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">The Team</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl md:text-7xl font-display font-black text-white uppercase mb-4"
          >
            Meet The <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
              Staff Team
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-muted-foreground font-heading text-xl max-w-2xl mx-auto mb-8"
          >
            Our dedicated team works around the clock to keep the server fun, fair, and running smoothly.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-heading font-bold uppercase tracking-wider text-sm border border-red-500/40 bg-red-500/10 text-red-400 cursor-not-allowed select-none"
          >
            <Lock className="w-4 h-4" />
            Staff Applications Closed
          </motion.div>
        </div>
      </section>

      <Staff />
      <Footer />
    </div>
  );
}
