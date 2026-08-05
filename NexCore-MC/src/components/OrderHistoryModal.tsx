import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { X, Package, Clock, CheckCircle, XCircle, AlertCircle, Loader2 } from "lucide-react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

interface Order {
  id: number;
  itemName: string;
  itemType: string;
  gamemode: string;
  price: string;
  status: string;
  notes: string | null;
  createdAt: string;
}

const statusConfig: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  pending: { icon: <Clock className="w-3.5 h-3.5" />, color: "text-amber-400 bg-amber-400/10 border-amber-400/20", label: "Pending" },
  confirmed: { icon: <AlertCircle className="w-3.5 h-3.5" />, color: "text-blue-400 bg-blue-400/10 border-blue-400/20", label: "Confirmed" },
  completed: { icon: <CheckCircle className="w-3.5 h-3.5" />, color: "text-green-400 bg-green-400/10 border-green-400/20", label: "Completed" },
  cancelled: { icon: <XCircle className="w-3.5 h-3.5" />, color: "text-red-400 bg-red-400/10 border-red-400/20", label: "Cancelled" },
};

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface OrderHistoryModalProps {
  onClose: () => void;
}

export function OrderHistoryModal({ onClose }: OrderHistoryModalProps) {
  const { player } = usePlayerAuth();
  const { discordUrl } = useServerSettings();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!player) return;
    fetch(`${BASE}/api/orders/my`, {
      headers: { Authorization: `Bearer ${player.token}` },
    })
      .then(r => r.json())
      .then(data => { setOrders(Array.isArray(data) ? data : []); })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [player]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", damping: 20, stiffness: 300 }}
        className="relative z-10 w-full max-w-lg bg-[#111] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-white z-10">
          <X className="w-5 h-5" />
        </button>

        <div className="bg-gradient-to-br from-primary/15 via-transparent to-accent/10 p-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center">
              <Package className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-display font-black text-white text-lg uppercase tracking-wider">Order History</h3>
              <p className="text-xs text-muted-foreground font-sans">{player?.minecraftUsername}</p>
            </div>
          </div>
        </div>

        <div className="p-4 max-h-[60vh] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-4xl mb-3">📦</div>
              <p className="text-muted-foreground font-sans text-sm">No orders yet</p>
              <p className="text-muted-foreground/60 font-sans text-xs mt-1">Head to the store to make your first purchase</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map(order => {
                const s = statusConfig[order.status] ?? statusConfig.pending;
                return (
                  <div key={order.id} className="bg-black/40 border border-white/8 rounded-xl p-4">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <div className="font-heading font-bold text-white text-sm">{order.itemName}</div>
                        <div className="text-xs text-muted-foreground font-sans capitalize">{order.gamemode} · {order.itemType}</div>
                      </div>
                      <span className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-heading font-bold ${s.color}`}>
                        {s.icon} {s.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-primary font-display font-black">$ {order.price}</span>
                      <span className="text-xs text-muted-foreground/60 font-sans">
                        {new Date(order.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </span>
                    </div>
                    {order.notes && (
                      <div className="mt-2 text-xs text-muted-foreground bg-white/5 rounded-lg p-2 font-sans">
                        📝 {order.notes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-white/8">
          <p className="text-center text-xs text-muted-foreground font-sans">
            Questions? Join <span className="text-primary font-bold">{discordUrl.replace("https://", "")}</span> for support.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
