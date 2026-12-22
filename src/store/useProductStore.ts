import { create } from 'zustand';
import { Product, ProductCategory, CustomerReview } from '../types';
import { db } from '../lib/firebase';
import { useNotificationStore } from './useNotificationStore';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
} from 'firebase/firestore';

interface ProductState {
  products: Product[];
  reviews: CustomerReview[];
  selectedCategory: ProductCategory | 'All';
  searchQuery: string;
  sortBy: 'price-asc' | 'price-desc' | 'rating' | 'stock';
  isFirebaseSynced: boolean;
  isLoading: boolean;

  initFirebaseSync: () => void;

  setCategory: (category: ProductCategory | 'All') => void;
  setSearchQuery: (query: string) => void;
  setSortBy: (sort: 'price-asc' | 'price-desc' | 'rating' | 'stock') => void;

  addProduct: (product: Omit<Product, 'id' | 'rating'>) => Promise<Product>;
  editProduct: (id: string, updated: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  adjustStock: (id: string, delta: number) => Promise<void>;

  addReview: (review: Omit<CustomerReview, 'id' | 'createdAt' | 'isPinned'>) => Promise<CustomerReview>;
  replyToReview: (id: string, reply: string) => Promise<void>;
  togglePinReview: (id: string) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;
  clearAllProductsAndReviews: () => Promise<void>;
}

const PRODUCTS_CACHE_KEY = 'yma_cached_products_v1';
const REVIEWS_CACHE_KEY = 'yma_cached_reviews_v1';

const normalizeProduct = (raw: any, docId?: string): Product => ({
  ...raw,
  id: String(raw?.id || docId || `p-${Date.now()}`),
  name: String(raw?.name || raw?.title || 'Solar Product'),
  category: (raw?.category || 'Solar Panels') as ProductCategory,
  priceTzs: Number(raw?.priceTzs ?? raw?.price ?? 0) || 0,
  stock: Number(raw?.stock ?? 0) || 0,
  lowStockThreshold: Number(raw?.lowStockThreshold ?? 5) || 5,
  rating: Number(raw?.rating ?? 5) || 5,
  imageUrl: String(raw?.imageUrl || raw?.image || ''),
  specifications: String(raw?.specifications || ''),
  description: String(raw?.description || ''),
});

const loadCachedProducts = (): Product[] => {
  try {
    const raw = localStorage.getItem(PRODUCTS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter((item) => item && !item._testTag)
          .map((item) => normalizeProduct(item));
      }
    }
  } catch (e) {
    console.error('Error reading cached products:', e);
  }
  return [];
};

const loadCachedReviews = (): CustomerReview[] => {
  try {
    const raw = localStorage.getItem(REVIEWS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error reading cached reviews:', e);
  }
  return [];
};

const initialProducts = loadCachedProducts();
const initialReviews = loadCachedReviews();

export const useProductStore = create<ProductState>((set, get) => ({
  products: initialProducts,
  reviews: initialReviews,
  selectedCategory: 'All',
  searchQuery: '',
  sortBy: 'rating',
  isFirebaseSynced: false,
  isLoading: initialProducts.length === 0,

  initFirebaseSync: () => {
    if (get().isFirebaseSynced) return;
    set({ isFirebaseSynced: true });

    // Sync Products from Firestore
    const productsRef = collection(db, 'products');
    onSnapshot(
      productsRef,
      (snapshot) => {
        if (snapshot.docs.length > 0) {
          const remoteProducts: Product[] = snapshot.docs
            .map((d) => ({ data: d.data(), docId: d.id }))
            .filter(({ data }) => data && !data._testTag)
            .map(({ data, docId }) => normalizeProduct(data, docId));
          try {
            localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(remoteProducts));
          } catch (e) {}
          set({ products: remoteProducts, isLoading: false });
        } else {
          set({ products: [], isLoading: false });
        }
      },
      (err) => {
        console.error('Firestore products sync error:', err);
        set({ isLoading: false });
      }
    );

    // Sync Reviews from Firestore
    const reviewsRef = collection(db, 'reviews');
    onSnapshot(
      reviewsRef,
      (snapshot) => {
        const remoteReviews: CustomerReview[] = snapshot.docs
          .map((d) => ({ ...(d.data() as any), id: (d.data() as any)?.id || d.id }))
          .filter((r) => r && !r._testTag) as CustomerReview[];
        try {
          localStorage.setItem(REVIEWS_CACHE_KEY, JSON.stringify(remoteReviews));
        } catch (e) {}
        set({ reviews: remoteReviews });
      },
      (err) => console.error('Firestore reviews sync error:', err)
    );
  },

  setCategory: (category) => set({ selectedCategory: category }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSortBy: (sort) => set({ sortBy: sort }),

  addProduct: async (newProdData) => {
    const id = `p-${Date.now()}`;
    const lowStockThreshold = newProdData.lowStockThreshold ?? 5;
    const newProduct: Product = {
      ...newProdData,
      id,
      lowStockThreshold,
      rating: 5.0,
    };

    // Optimistic UI update
    set((state) => ({ products: [newProduct, ...state.products] }));

    try {
      await setDoc(doc(db, 'products', id), JSON.parse(JSON.stringify(newProduct)));

      // Trigger system notification to all users via Firestore notification channel
      useNotificationStore.getState().addNotification({
        title: `Bidhaa Mpya: ${newProduct.name}`,
        titleSw: `Bidhaa Mpya: ${newProduct.name}`,
        message: `Bidhaa mpya ya ${newProduct.category} ("${newProduct.name}") kwa TZS ${newProduct.priceTzs.toLocaleString()} imeongezwa kwenye duka!`,
        messageSw: `Bidhaa mpya ya ${newProduct.category} ("${newProduct.name}") kwa TZS ${newProduct.priceTzs.toLocaleString()} imeongezwa kwenye duka!`,
        type: 'promo',
        isPush: true,
      });

      // Check stock status for initial low or out of stock alert
      if (newProduct.stock === 0) {
        useNotificationStore.getState().addNotification({
          title: `🚨 Emergency Alert: Out of Stock!`,
          titleSw: `🚨 Tahadhari ya Dharura: Bidhaa Imeisha!`,
          message: `"${newProduct.name}" is completely out of stock (Stock = 0). Please restock immediately!`,
          messageSw: `Bidhaa "${newProduct.name}" imeisha kabisa kwenye duka (Stock = 0). Tafadhali ongeza mzigo dharura!`,
          type: 'system',
          isPush: true,
        });
      } else if (newProduct.stock > 0 && newProduct.stock <= lowStockThreshold) {
        useNotificationStore.getState().addNotification({
          title: `⚠️ Low Stock Alert: ${newProduct.name}`,
          titleSw: `⚠️ Tahadhari ya Stock: ${newProduct.name}`,
          message: `Only ${newProduct.stock} unit(s) remaining for "${newProduct.name}" (Threshold <= ${lowStockThreshold}). Please order new stock soon.`,
          messageSw: `Kiasi cha "${newProduct.name}" kimebaki ${newProduct.stock} tu (Stock Inakaribia Kuisha <= ${lowStockThreshold}). Tafadhali ongeza mzigo mapema.`,
          type: 'system',
          isPush: true,
        });
      }
    } catch (err) {
      console.error('Error saving product to Firebase:', err);
    }

    return newProduct;
  },

  editProduct: async (id, updated) => {
    const existing = get().products.find((p) => p.id === id);
    const updatedStock = updated.stock !== undefined ? updated.stock : existing?.stock;
    const threshold = updated.lowStockThreshold ?? existing?.lowStockThreshold ?? 5;
    const prodName = updated.name || existing?.name || 'Product';

    // Optimistic local state update
    set((state) => ({
      products: state.products.map((p) => (p.id === id ? { ...p, ...updated } : p)),
    }));

    try {
      await updateDoc(doc(db, 'products', id), updated);

      if (updatedStock !== undefined) {
        if (updatedStock === 0) {
          useNotificationStore.getState().addNotification({
            title: `🚨 Emergency Alert: Out of Stock!`,
            titleSw: `🚨 Tahadhari ya Dharura: Bidhaa Imeisha!`,
            message: `"${prodName}" is completely out of stock (Stock = 0). Please restock immediately!`,
            messageSw: `Bidhaa "${prodName}" imeisha kabisa kwenye duka (Stock = 0). Tafadhali ongeza mzigo dharura!`,
            type: 'system',
            isPush: true,
          });
        } else if (updatedStock > 0 && updatedStock <= threshold) {
          useNotificationStore.getState().addNotification({
            title: `⚠️ Low Stock Alert: ${prodName}`,
            titleSw: `⚠️ Tahadhari ya Stock: ${prodName}`,
            message: `Only ${updatedStock} unit(s) remaining for "${prodName}" (Threshold <= ${threshold}). Please order new stock soon.`,
            messageSw: `Kiasi cha "${prodName}" kimebaki ${updatedStock} tu (Stock Inakaribia Kuisha <= ${threshold}). Tafadhali ongeza mzigo mapema.`,
            type: 'system',
            isPush: true,
          });
        }
      }
    } catch (err) {
      console.error('Error updating product in Firebase:', err);
    }
  },

  deleteProduct: async (id) => {
    set((state) => ({
      products: state.products.filter((p) => p.id !== id),
    }));

    try {
      await deleteDoc(doc(db, 'products', id));
    } catch (err) {
      console.error('Error deleting product from Firebase:', err);
    }
  },

  adjustStock: async (id, delta) => {
    const product = get().products.find((p) => p.id === id);
    if (!product) return;

    const newStock = Math.max(0, product.stock + delta);
    const threshold = product.lowStockThreshold ?? 5;

    set((state) => ({
      products: state.products.map((p) => (p.id === id ? { ...p, stock: newStock } : p)),
    }));

    try {
      await updateDoc(doc(db, 'products', id), { stock: newStock });

      if (newStock === 0) {
        useNotificationStore.getState().addNotification({
          title: `🚨 Emergency Alert: Out of Stock!`,
          titleSw: `🚨 Tahadhari ya Dharura: Bidhaa Imeisha!`,
          message: `"${product.name}" is completely out of stock (Stock = 0). Please restock immediately!`,
          messageSw: `Bidhaa "${product.name}" imeisha kabisa kwenye duka (Stock = 0). Tafadhali ongeza mzigo dharura!`,
          type: 'system',
          isPush: true,
        });
      } else if (newStock > 0 && newStock <= threshold) {
        useNotificationStore.getState().addNotification({
          title: `⚠️ Low Stock Alert: ${product.name}`,
          titleSw: `⚠️ Tahadhari ya Stock: ${product.name}`,
          message: `Only ${newStock} unit(s) remaining for "${product.name}" (Threshold <= ${threshold}). Please order new stock soon.`,
          messageSw: `Kiasi cha "${product.name}" kimebaki ${newStock} tu (Stock Inakaribia Kuisha <= ${threshold}). Tafadhali ongeza mzigo mapema.`,
          type: 'system',
          isPush: true,
        });
      }
    } catch (err) {
      console.error('Error adjusting stock in Firebase:', err);
    }
  },

  addReview: async (reviewData) => {
    const id = `r-${Date.now()}`;
    const newReview: CustomerReview = {
      ...reviewData,
      id,
      isPinned: false,
      createdAt: new Date().toISOString().split('T')[0],
    };

    set((state) => ({ reviews: [newReview, ...state.reviews] }));

    try {
      await setDoc(doc(db, 'reviews', id), JSON.parse(JSON.stringify(newReview)));
    } catch (err) {
      console.error('Error saving review to Firebase:', err);
    }

    return newReview;
  },

  replyToReview: async (id, reply) => {
    set((state) => ({
      reviews: state.reviews.map((r) => (r.id === id ? { ...r, adminReply: reply } : r)),
    }));

    try {
      await updateDoc(doc(db, 'reviews', id), { adminReply: reply });
    } catch (err) {
      console.error('Error saving review reply to Firebase:', err);
    }
  },

  togglePinReview: async (id) => {
    const review = get().reviews.find((r) => r.id === id);
    if (!review) return;

    const newPin = !review.isPinned;
    set((state) => ({
      reviews: state.reviews.map((r) => (r.id === id ? { ...r, isPinned: newPin } : r)),
    }));

    try {
      await updateDoc(doc(db, 'reviews', id), { isPinned: newPin });
    } catch (err) {
      console.error('Error updating review pin in Firebase:', err);
    }
  },

  deleteReview: async (id) => {
    set((state) => ({
      reviews: state.reviews.filter((r) => r.id !== id),
    }));

    try {
      await deleteDoc(doc(db, 'reviews', id));
    } catch (err) {
      console.error('Error deleting review from Firebase:', err);
    }
  },

  clearAllProductsAndReviews: async () => {
    const currentProducts = get().products;
    const currentReviews = get().reviews;

    set({ products: [], reviews: [] });

    for (const p of currentProducts) {
      deleteDoc(doc(db, 'products', p.id)).catch(() => {});
    }
    for (const r of currentReviews) {
      deleteDoc(doc(db, 'reviews', r.id)).catch(() => {});
    }
  },
}));

// Initialize Firebase sync automatically
useProductStore.getState().initFirebaseSync();
