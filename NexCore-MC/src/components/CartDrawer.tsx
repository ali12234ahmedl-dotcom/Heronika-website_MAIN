import { AnimatePresence, motion } from "framer-motion";
import { X, Trash2, ShoppingCart, MessageCircle, Package } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

function parsePrice(price: string | undefined): number {
  if (!price) return 0;
  return parseFloat(price.replace(/[^0-9.]/g, "")) || 0;
}

export function CartDrawer() {
  const { items, removeItem, clearCart, isOpen, closeCart, totalCount } = useCart();
  const { discordUrl } = useServerSettings();

  const subtotal = items.reduce((sum, item) => {
    const p = parsePrice(item.salePrice || item.price);
    return sum + p * item.qty;
  }, 0);

  const handleCheckout = () => {
    window.open(discordUrl || "https://discord.gg/", "_blank");
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed right-0 top-0 h-full w-full max-w-sm z-50 bg-[#0f0f0f] border-l border-border/40 flex flex-col shadow-2xl"
          >
            <div className="h-1 bg-gradient-to-r from-primary to-accent" />

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border/30">
              <div className="flex items-center gap-2.5">
                <ShoppingCart className="w-5 h-5 text-primary" />
                <h2 className="font-display font-black text-white uppercase tracking-wider">Cart</h2>
                {totalCount > 0 && (
                  <span className="bg-primary text-white text-xs font-heading font-bold px-2 py-0.5 rounded-full">
                    {totalCount}
                  </span>
                )}
              </div>
              <button onClick={closeCart} className="text-muted-foreground hover:text-white transition-colors p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-4 text-center py-16">
                  <div className="w-16 h-16 rounded-2xl border border-border/40 bg-card flex items-center justify-center">
                    <Package className="w-7 h-7 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">Your cart is empty</p>
                  <p className="text-muted-foreground/60 text-xs font-sans">Browse the store and add items</p>
                </div>
              ) : (
                items.map(item => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="bg-card border border-border/30 rounded-xl p-4 flex items-start gap-3"
                  >
                    <div className="text-2xl shrink-0">{item.icon}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-heading font-bold text-sm truncate">{item.name}</p>
                      <p className="text-muted-foreground text-xs font-sans">{item.gamemode}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {item.salePrice ? (
                          <>
                            <span className="text-muted-foreground text-xs line-through font-heading">${item.price}</span>
                            <span className="text-primary font-display font-black text-sm">${item.salePrice}</span>
                          </>
                        ) : (
                          <span className="text-primary font-display font-black text-sm">${item.price}</span>
                        )}
                        {item.qty > 1 && (
                          <span className="text-muted-foreground/60 text-xs font-sans">× {item.qty}</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-muted-foreground hover:text-red-400 transition-colors p-1 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                ))
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t border-border/30 px-5 py-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">Total</span>
                  <span className="text-white font-display font-black text-xl">${subtotal.toFixed(0)}</span>
                </div>
                <p className="text-xs text-muted-foreground/60 font-sans text-center">
                  You will be redirected to our Discord to complete your purchase.
                </p>
                <button
                  onClick={handleCheckout}
                  className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all shadow-[0_0_20px_hsl(var(--primary)_/_0.3)]"
                >
                  <MessageCircle className="w-4 h-4" />
                  Purchase on Discord
                </button>
                <button
                  onClick={clearCart}
                  className="w-full py-2 text-xs text-muted-foreground hover:text-red-400 font-heading font-semibold uppercase tracking-wider transition-colors"
                >
                  Clear Cart
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
