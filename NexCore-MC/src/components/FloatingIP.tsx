import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Copy, Check, Server } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

export function FloatingIP() {
  const [isVisible, setIsVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const { serverIp: serverIP } = useServerSettings();

  useEffect(() => {
    const handleScroll = () => {
      setIsVisible(window.scrollY > 300);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(serverIP);
    setCopied(true);
    toast({
      title: "IP Copied!",
      description: `Ready to join ${serverIP}`,
    });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className="fixed bottom-6 right-6 z-50"
        >
          <div 
            onClick={handleCopy}
            className="flex items-center gap-3 bg-gradient-to-r from-primary to-accent p-2 pl-4 pr-3 rounded-full cursor-pointer shadow-[0_10px_30px_hsl(var(--primary)_/_0.4)] hover:scale-105 hover:shadow-[0_10px_40px_hsl(var(--primary)_/_0.6)] transition-all border border-white/20 backdrop-blur-md"
          >
            <Server className="w-5 h-5 text-white" />
            <div className="flex flex-col">
              <span className="text-[10px] font-heading uppercase text-white/80 leading-none mb-0.5 tracking-wider">Join Server</span>
              <span className="font-display font-bold text-white text-sm leading-none">{serverIP}</span>
            </div>
            <div className="ml-2 bg-white/20 p-2 rounded-full">
              {copied ? <Check className="w-4 h-4 text-white" /> : <Copy className="w-4 h-4 text-white" />}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
