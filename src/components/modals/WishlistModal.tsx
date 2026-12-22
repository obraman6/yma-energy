import React, { useState } from 'react';
import { X, Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useProductStore } from '../../store/useProductStore';
import { useCartStore } from '../../store/useCartStore';
import { useLanguage } from '../../context/LanguageContext';
import { ConfirmModal } from './ConfirmModal';
import { Product } from '../../types';

interface WishlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProduct: (product: Product) => void;
}

export const WishlistModal: React.FC<WishlistModalProps> = ({
  isOpen,
  onClose,
  onOpenProduct,
}) => {
  const { language } = useLanguage();
  const savedIds = useWishlistStore((s) => s.savedProductIds);
  const toggleWishlist = useWishlistStore((s) => s.toggleWishlist);
  const products = useProductStore((s) => s.products);
  const addToCart = useCartStore((s) => s.addToCart);

  const [pendingRemove, setPendingRemove] = useState<Product | null>(null);

  if (!isOpen) return null;

  const savedProducts = products.filter((p) => savedIds.includes(p.id));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1520]/75 backdrop-blur-sm overflow-y-auto">
      <div className="yma-modal relative w-full max-w-lg shadow-2xl overflow-hidden my-6">
        <div className="p-5 bg-gradient-to-r from-[#0D1520] to-[#172538] text-white flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Heart className="w-5 h-5 text-[#F05A3E] fill-[#F05A3E]" />
            <h2 className="font-heading text-base font-extrabold">
              {language === 'sw'
                ? `Bidhaa Zilizohifadhiwa (${savedProducts.length})`
                : `Saved Favorites (${savedProducts.length})`}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
            aria-label={language === 'sw' ? 'Funga' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[70vh] overflow-y-auto space-y-3">
          {savedProducts.length === 0 ? (
            <div className="text-center py-8 space-y-2 text-[var(--yma-muted)]">
              <Heart className="w-12 h-12 mx-auto opacity-30" />
              <p className="font-heading text-sm font-bold text-[var(--yma-text-primary)]">
                {language === 'sw' ? 'Orodha ya vipendwa ni tupu.' : 'Your wishlist is empty.'}
              </p>
              <p className="text-xs">
                {language === 'sw'
                  ? 'Bonyeza alama ya moyo kwenye bidhaa yoyote kuihifadhi.'
                  : 'Click the heart icon on any product to save it for later.'}
              </p>
            </div>
          ) : (
            savedProducts.map((prod) => (
              <div
                key={prod.id}
                className="p-3.5 rounded-[16px] border border-[var(--yma-border-subtle)] bg-[var(--yma-input)] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-14 h-14 object-cover rounded-[12px] border border-[var(--yma-border-subtle)] shrink-0"
                  />
                  <div className="min-w-0">
                    <h3
                      onClick={() => {
                        onClose();
                        onOpenProduct(prod);
                      }}
                      className="font-heading text-xs font-bold text-[var(--yma-text-primary)] truncate cursor-pointer hover:text-[var(--yma-primary)]"
                    >
                      {prod.name}
                    </h3>
                    <p className="price-number text-xs font-extrabold text-[var(--yma-primary)] mt-0.5">
                      TZS {prod.priceTzs.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => addToCart(prod, 1)}
                    className="btn-yma-primary px-3 py-2 text-xs flex items-center gap-1"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{language === 'sw' ? 'Ongeza' : 'Add'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRemove(prod)}
                    className="p-2 rounded-[12px] border border-[#C62828]/25 dark:border-[#EF5350]/35 text-[var(--yma-error)] hover:bg-[#C62828]/10 transition-colors"
                    aria-label={language === 'sw' ? 'Ondoa kwenye vipendwa' : 'Remove from wishlist'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={!!pendingRemove}
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove) {
            toggleWishlist(pendingRemove.id);
          }
          setPendingRemove(null);
        }}
        title={language === 'sw' ? 'Ondoa Kwenye Vipendwa?' : 'Remove from Wishlist?'}
        message={
          language === 'sw'
            ? `Je, una uhakika unataka kuondoa "${pendingRemove?.name || ''}" kwenye orodha yako ya vipendwa?`
            : `Are you sure you want to remove "${pendingRemove?.name || ''}" from your saved favorites?`
        }
        type="delete"
      />
    </div>
  );
};
