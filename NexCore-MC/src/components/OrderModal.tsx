import { useState } from "react";
import { motion } from "framer-motion";
import { X, ShoppingCart, CheckCircle, Loader2, Package, Gift, User, Heart } from "lucide-react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

interface OrderModalProps {
  item: { name: string; price: string; type: string; gamemode: string };
  onClose: () => void;
  onLoginRequired: () => void;
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function OrderModal({ item, onClose, onLoginRequired }: OrderModalProps) {
  const { player } = usePlayerAuth();
  const { discordUrl } = useServerSettings();
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [isGift, setIsGift] = useState(false);
  const [recipientIgn, setRecipientIgn] = useState("");
  const [giftMessage, setGiftMessage] = useState("");

  if (!player) {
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
          className="relative z-10 w-full max-w-sm bg-[#111] border border-white/10 rounded-2xl p-6 text-center shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-white">
            <X className="w-5 h-5" />
          </button>
          <div className="text-4xl mb-3">🔐</div>
          <h3 className="font-display font-black text-white text-lg uppercase tracking-wider mb-2">Login Required</h3>
          <p className="text-sm text-muted-foreground font-sans mb-4">
            You need to be logged in to place an order.
          </p>
          <button
            onClick={() => { onClose(); onLoginRequired(); }}
            className="w-full bg-primary hover:bg-primary/90 text-white font-heading font-bold uppercase tracking-wider text-sm py-2.5 rounded-xl transition-all"
          >
            Sign In / Register
          </button>
        </motion.div>
      </div>
    );
  }

  const handleOrder = async () => {
    if (isGift && !recipientIgn.trim()) {
      setError("Please enter the recipient's Minecraft username.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const orderNotes = isGift
        ? `🎁 GIFT PURCHASE for: ${recipientIgn.trim()}${giftMessage.trim() ? ` | Message: "${giftMessage.trim()}"` : ""}`
        : null;

      const res = await fetch(`${BASE}/api/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${player.token}`,
        },
        body: JSON.stringify({
          itemName: item.name,
          itemType: item.type,
          gamemode: item.gamemode,
          price: item.price,
          notes: orderNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to place order");
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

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
        className="relative z-10 w-full max-w-sm bg-[#111] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-white z-10">
          <X className="w-5 h-5" />
        </button>

        {done ? (
          <div className="p-8 text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", damping: 15 }}
            >
              <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
            </motion.div>
            <h3 className="font-display font-black text-white text-xl uppercase tracking-wider mb-2">Order Placed!</h3>
            <p className="text-sm text-muted-foreground font-sans mb-1">
              Your order for <span className="text-white font-bold">{item.name}</span> has been submitted.
            </p>
            <p className="text-sm text-muted-foreground font-sans mb-4">
              Our staff will process it and contact you on Discord. Join <span className="text-primary font-bold">{discordUrl.replace("https://", "")}</span> if you haven't already.
            </p>
            <div className="bg-black/40 rounded-xl p-3 mb-4 text-left space-y-1.5">
              <div className="flex justify-between text-xs font-sans">
                <span className="text-muted-foreground">Order ID</span>
                <span className="text-white font-mono">#{Math.floor(Math.random() * 90000) + 10000}</span>
              </div>
              <div className="flex justify-between text-xs font-sans">
                <span className="text-muted-foreground">Minecraft User</span>
                <span className="text-white">{player.minecraftUsername}</span>
              </div>
              <div className="flex justify-between text-xs font-sans">
                <span className="text-muted-foreground">Item</span>
                <span className="text-primary font-bold">{item.name}</span>
              </div>
              <div className="flex justify-between text-xs font-sans">
                <span className="text-muted-foreground">Price</span>
                <span className="text-white">$ {item.price}</span>
              </div>
              <div className="flex justify-between text-xs font-sans">
                <span className="text-muted-foreground">Status</span>
                <span className="text-amber-400 font-bold">Pending</span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-full bg-primary hover:bg-primary/90 text-white font-heading font-bold uppercase tracking-wider text-sm py-2.5 rounded-xl transition-all"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="bg-gradient-to-br from-primary/15 via-transparent to-accent/10 p-6 pb-4">
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-display font-black text-white text-lg uppercase tracking-wider">Confirm Order</h3>
                  <p className="text-xs text-muted-foreground font-sans">Review your purchase</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-black/40 rounded-xl p-4 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">Item</span>
                  <span className="text-white font-bold text-sm">{item.name}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">Gamemode</span>
                  <span className="text-sm text-white capitalize">{item.gamemode}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">Price</span>
                  <span className="text-primary font-display font-black text-lg">$ {item.price}</span>
                </div>
                <div className="border-t border-white/10 pt-2 mt-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">Purchaser MC</span>
                    <span className="text-green-400 font-bold text-sm">{player.minecraftUsername}</span>
                  </div>
                </div>
              </div>

              {/* Gift to a Friend Toggle */}
              <div className="bg-white/[0.02] border border-border/50 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Gift className={`w-4 h-4 ${isGift ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-xs font-heading uppercase tracking-wider text-white font-bold">
                      Gift to a Friend?
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsGift(!isGift)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      isGift ? "bg-primary" : "bg-white/10"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        isGift ? "translate-x-4.5" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {isGift && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-2.5 pt-1"
                  >
                    <div>
                      <label className="text-[11px] font-heading uppercase text-muted-foreground block mb-1">
                        Recipient Minecraft Username <span className="text-red-400">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={recipientIgn}
                        onChange={(e) => setRecipientIgn(e.target.value)}
                        placeholder="e.g. Notch, Alex99"
                        className="w-full bg-background border border-border/60 focus:border-primary rounded-xl px-3 py-1.5 text-xs text-white font-sans outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-heading uppercase text-muted-foreground block mb-1">
                        Gift Message (Optional)
                      </label>
                      <input
                        type="text"
                        value={giftMessage}
                        onChange={(e) => setGiftMessage(e.target.value)}
                        placeholder="Happy Birthday! Enjoy the rank!"
                        maxLength={80}
                        className="w-full bg-background border border-border/60 focus:border-primary rounded-xl px-3 py-1.5 text-xs text-white font-sans outline-none"
                      />
                    </div>
                  </motion.div>
                )}
              </div>

              <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                <Package className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-200/80 font-sans leading-relaxed">
                  After placing your order, our staff will contact you on Discord to arrange payment and delivery. Join <span className="text-amber-400 font-bold">{discordUrl.replace("https://", "")}</span> to receive updates.
                </p>
              </div>

              {error && (
                <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 font-sans">
                  {error}
                </p>
              )}

              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 border border-white/10 text-muted-foreground hover:text-white hover:border-white/20 font-heading font-bold uppercase tracking-wider text-sm py-2.5 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleOrder}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white font-heading font-bold uppercase tracking-wider text-sm py-2.5 rounded-xl transition-all shadow-lg shadow-primary/30"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShoppingCart className="w-4 h-4" />}
                  Place Order
                </button>
              </div>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
