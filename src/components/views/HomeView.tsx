import React, { useState } from 'react';
import {
  ShoppingBag,
  Wrench,
  ShieldAlert,
  ShieldCheck,
  Star,
  ArrowRight,
  Heart,
  ShoppingCart,
  Play,
  ExternalLink,
  Settings,
  ChevronDown,
  ChevronUp,
  Sun,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useProductStore } from '../../store/useProductStore';
import { useServicesStore } from '../../store/useServicesStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import { useCartStore } from '../../store/useCartStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useToastStore } from '../../store/useToastStore';
import { useCompanySettingsStore } from '../../store/useCompanySettingsStore';
import { Product, Branch } from '../../types';
import { ConcentricSpinner } from '../common/ConcentricSpinner';
import { getYouTubeEmbedUrl, detectVideoAspectRatio } from '../common/HowToUseAppSection';
import { getStockStatus } from '../../utils/stockUtils';

interface HomeViewProps {
  setActiveTab: (tab: string) => void;
  openProductModal: (product: Product) => void;
  openBranchMapModal?: (branch: Branch) => void;
  openAuthModal?: () => void;
}

const getYouTubeThumbnailUrl = (url?: string): string | null => {
  if (!url) return null;
  const match = url.match(
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=|shorts\/)|youtu\.be\/)([^"&?\/\s]{11})/i
  );
  return match && match[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : null;
};

export const HomeView: React.FC<HomeViewProps> = ({
  setActiveTab,
  openProductModal,
  openAuthModal,
}) => {
  const { t, language } = useLanguage();
  const { user } = useAuthStore();
  const { settings } = useCompanySettingsStore();
  const enableShopModule = settings.enableShopModule !== false;

  const { products, reviews, isLoading: isProductsLoading } = useProductStore();
  const { services, isLoading: isServicesLoading } = useServicesStore();
  const { toggleWishlist, isInWishlist } = useWishlistStore();
  const addToCart = useCartStore((s) => s.addToCart);

  const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
  const [isVideoExpanded, setIsVideoExpanded] = useState(false);
  const [heroTilt, setHeroTilt] = useState({ rx: 0, ry: 0 });

  const isStaffOrAdmin =
    user?.role === 'SUPER_ADMIN' ||
    user?.role === 'ADMIN' ||
    user?.role === 'STAFF_ADMIN' ||
    user?.role === 'MANAGER';

  const rawVideoUrl = settings.tutorialVideoUrl?.trim() || '';
  const embedUrl = getYouTubeEmbedUrl(rawVideoUrl);
  const videoThumbUrl = getYouTubeThumbnailUrl(rawVideoUrl);
  const videoRatio = detectVideoAspectRatio(rawVideoUrl, settings.tutorialVideoAspectRatio);

  const videoTitle =
    settings.tutorialVideoTitle?.trim() ||
    (language === 'sw'
      ? 'Jinsi ya Kutumia YMA ENERGY'
      : 'How to Use YMA ENERGY');

  const checkAuth = () => {
    if (!user) {
      useToastStore.getState().showToast({
        title: language === 'sw' ? 'Ingia kwenye Akaunti' : 'Login Required',
        message:
          language === 'sw'
            ? 'Tafadhali ingia au jisajili kwanza ili uweze kuendelea.'
            : 'Please sign in or register first to continue.',
        type: 'warning',
      });
      openAuthModal?.();
      return false;
    }
    return true;
  };

  const handleAddToCart = (product: Product) => {
    if (!checkAuth()) return;
    addToCart(product, 1);
  };

  const handleToggleWishlist = (productId: string) => {
    if (!checkAuth()) return;
    toggleWishlist(productId);
  };

  const toggleReviewExpand = (id: string) => {
    setExpandedReviews((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroTilt({ rx: -y * 4, ry: x * 4.5 });
  };

  const handleHeroMouseLeave = () => {
    setHeroTilt({ rx: 0, ry: 0 });
  };

  const featuredProducts = products.slice(0, 4);
  const featuredServices = services.slice(0, 4);
  const pinnedReviews = reviews.filter((r) => r.isPinned);
  const displayReviews = pinnedReviews.length > 0 ? pinnedReviews : reviews;

  // Exactly 4 Quick Actions per Design System: Shop, Services, Emergency, Warranty
  const quickActions = [
    {
      id: 'shop',
      label: language === 'sw' ? 'Shop' : 'Shop',
      sublabel: language === 'sw' ? 'Vifaa vya Sola' : 'Solar Gear',
      icon: ShoppingBag,
      accentBg: 'bg-[#D29F22]/15 dark:bg-[#E5C065]/15',
      accentText: 'text-[#D29F22] dark:text-[#E5C065]',
      action: () => setActiveTab(enableShopModule ? 'shop' : 'services'),
    },
    {
      id: 'services',
      label: language === 'sw' ? 'Services' : 'Services',
      sublabel: language === 'sw' ? 'Ufungaji & Ukaguzi' : 'Installation',
      icon: Wrench,
      accentBg: 'bg-[#1B598C]/15 dark:bg-[#4A96D6]/18',
      accentText: 'text-[#1B598C] dark:text-[#6EB2EA]',
      action: () => setActiveTab('services'),
    },
    {
      id: 'emergency',
      label: language === 'sw' ? 'Emergency' : 'Emergency',
      sublabel: language === 'sw' ? 'Matengenezo 24/7' : '24/7 Repairs',
      icon: ShieldAlert,
      accentBg: 'bg-[#F05A3E]/15',
      accentText: 'text-[#F05A3E]',
      action: () => setActiveTab('repairs'),
    },
    {
      id: 'warranty',
      label: language === 'sw' ? 'Warranty' : 'Warranty',
      sublabel: language === 'sw' ? 'Dhamana & Dai' : 'Claims',
      icon: ShieldCheck,
      accentBg: 'bg-[#2E7D32]/15 dark:bg-[#4CAF50]/18',
      accentText: 'text-[#2E7D32] dark:text-[#4CAF50]',
      action: () => setActiveTab('account'),
    },
  ];

  return (
    <div className="space-y-5 pb-6">
      {/* 1. CINEMATIC 3D HERO CARD (32px radius, #0D1520 → #172538 → #282012, gold border, radials, 3D tilt, sheen sweep) */}
      <section
        className="yma-hero-wrapper"
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        style={{
          transform: `perspective(1100px) rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry}deg)`,
        }}
      >
        <div className="yma-hero-inner text-white p-5 sm:p-7 lg:p-8">
          {/* Sheen Sweep (ONLY on Hero Card) */}
          <div className="yma-hero-sheen" aria-hidden="true" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <div className="yma-pill inline-flex items-center gap-1.5 px-3 py-1 bg-[#F6C445]/15 text-[#FFF4D2] border border-[#F6C445]/40">
                <Sun className="w-3 h-3 text-[#F6C445]" />
                <span>{t('brandName')}</span>
              </div>

              <h1 className="font-heading text-xl sm:text-3xl lg:text-[34px] font-black tracking-[-0.7px] leading-[1.12] text-white">
                {t('heroTitle')}
              </h1>

              <p className="text-xs sm:text-sm text-[#D1D1D1] leading-relaxed max-w-xl">
                {t('heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {enableShopModule ? (
                  <>
                    <button
                      onClick={() => setActiveTab('shop')}
                      className="btn-yma-primary px-5 py-2.5 text-xs sm:text-sm flex items-center gap-2"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{t('heroCtaShop')}</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('services')}
                      className="font-heading px-5 py-2.5 rounded-[12px] bg-white/10 hover:bg-white/18 text-white font-bold text-xs sm:text-sm border border-white/20 backdrop-blur-md flex items-center gap-2 transition-all active:scale-95"
                    >
                      <Wrench className="w-4 h-4 text-[#F6C445]" />
                      <span>{t('quickActionServices')}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => setActiveTab('services')}
                      className="btn-yma-primary px-5 py-2.5 text-xs sm:text-sm flex items-center gap-2"
                    >
                      <Wrench className="w-4 h-4" />
                      <span>{language === 'sw' ? 'Omba Huduma ya Ufundi' : 'Request Solar Service'}</span>
                    </button>

                    <button
                      onClick={() => setActiveTab('repairs')}
                      className="font-heading px-5 py-2.5 rounded-[12px] bg-[#F05A3E]/20 hover:bg-[#F05A3E]/30 text-white font-bold text-xs sm:text-sm border border-[#F05A3E]/45 backdrop-blur-md flex items-center gap-2 transition-all active:scale-95"
                    >
                      <ShieldAlert className="w-4 h-4 text-[#F05A3E]" />
                      <span>{language === 'sw' ? 'Matengenezo ya Dharura' : 'Emergency Repairs'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Subtle Brand Visual on Desktop Hero Right */}
            <div className="hidden lg:flex items-center justify-center shrink-0 pr-2">
              <div className="w-36 h-36 flex items-center justify-center opacity-95">
                <img
                  src="/logo.svg"
                  alt="YMA ENERGY GROUP"
                  className="w-full h-full object-contain drop-shadow-[0_12px_32px_rgba(246,196,69,0.32)]"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. EXACTLY 4 QUICK ACTIONS: Shop, Services, Emergency, Warranty */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {quickActions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={item.action}
              className="yma-card p-3.5 hover:border-[var(--yma-primary)] transition-all shadow-xs hover:shadow-md flex items-center gap-3 text-left group active:scale-[0.98]"
            >
              <div
                className={`w-10 h-10 rounded-[12px] ${item.accentBg} ${item.accentText} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="font-heading text-sm font-extrabold text-[var(--yma-text-primary)] block leading-tight truncate">
                  {item.label}
                </span>
                <span className="text-[11px] text-[var(--yma-muted)] block truncate mt-0.5">
                  {item.sublabel}
                </span>
              </div>
            </button>
          );
        })}
      </section>

      {/* 3. COMPACT HORIZONTAL TUTORIAL VIDEO CARD (116x66px thumbnail + title + "Gusa kutazama video", expands on click) */}
      {embedUrl && (
        <section className="yma-card overflow-hidden shadow-xs transition-all">
          <div className="p-3 sm:p-3.5 flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setIsVideoExpanded((prev) => !prev)}
              className="flex items-center gap-3.5 flex-1 min-w-0 text-left group"
              aria-expanded={isVideoExpanded}
            >
              {/* Thumbnail 116x66px */}
              <div className="relative w-[116px] h-[66px] rounded-[12px] overflow-hidden bg-[#0D1520] shrink-0 border border-[var(--yma-border-subtle)]">
                {videoThumbUrl ? (
                  <img
                    src={videoThumbUrl}
                    alt={videoTitle}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#0D1520] to-[#172538]" />
                )}
                <div className="absolute inset-0 bg-[#0D1520]/40 flex items-center justify-center group-hover:bg-[#0D1520]/25 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-[#F6C445] text-[#19171B] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </div>
                </div>
              </div>

              <div className="flex-1 min-w-0 space-y-0.5">
                <span className="micro-label text-[var(--yma-primary)] block">
                  {language === 'sw' ? 'Video ya Mwongozo' : 'Tutorial Video'}
                </span>
                <h2 className="font-heading text-sm font-extrabold text-[var(--yma-text-primary)] line-clamp-1">
                  {videoTitle}
                </h2>
                <p className="text-[11px] font-medium text-[var(--yma-muted)] flex items-center gap-1">
                  <span>
                    {isVideoExpanded
                      ? language === 'sw'
                        ? 'Gusa kufunga video'
                        : 'Tap to collapse video'
                      : language === 'sw'
                      ? 'Gusa kutazama video'
                      : 'Tap to watch video'}
                  </span>
                  {isVideoExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5 text-[var(--yma-primary)]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--yma-primary)]" />
                  )}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {rawVideoUrl && (
                <a
                  href={rawVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-[12px] bg-[var(--yma-input)] text-[var(--yma-text-secondary)] hover:text-[var(--yma-primary)] border border-[var(--yma-border-subtle)] transition-colors"
                  title={language === 'sw' ? 'Fungua YouTube' : 'Open on YouTube'}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {isStaffOrAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('account')}
                  className="p-2 rounded-[12px] bg-[var(--yma-input)] text-[var(--yma-text-secondary)] hover:text-[var(--yma-primary)] border border-[var(--yma-border-subtle)] transition-colors"
                  title={language === 'sw' ? 'Mipangilio ya Video' : 'Video Settings'}
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {isVideoExpanded && (
            <div className="px-3.5 pb-4 pt-2 border-t border-[var(--yma-border-subtle)] flex justify-center animate-fade-in">
              <div
                className={`relative overflow-hidden bg-black border border-[var(--yma-border-subtle)] shadow-lg ${
                  videoRatio === '9:16'
                    ? 'aspect-[9/16] w-full max-w-[280px] rounded-[16px]'
                    : videoRatio === '1:1'
                    ? 'aspect-square w-full max-w-[360px] rounded-[16px]'
                    : 'aspect-video w-full max-w-2xl rounded-[16px]'
                }`}
              >
                <iframe
                  src={embedUrl}
                  title={videoTitle}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            </div>
          )}
        </section>
      )}

      {/* 4. FEATURED PRODUCTS OR SERVICES (Content Cards: 16px radius, 1px subtle border) */}
      {enableShopModule ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg sm:text-xl font-extrabold tracking-[-0.4px] text-[var(--yma-text-primary)]">
              {t('featuredProducts')}
            </h2>

            <button
              onClick={() => setActiveTab('shop')}
              className="font-heading text-xs font-bold text-[var(--yma-primary)] flex items-center gap-1 hover:underline"
            >
              <span>{t('navShop')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 min-[640px]:grid-cols-3 lg:grid-cols-4 gap-3">
            {isProductsLoading ? (
              <div className="yma-card col-span-full py-12 text-center">
                <ConcentricSpinner
                  size="md"
                  text={language === 'sw' ? 'Inapakia bidhaa zilizo bora...' : 'Loading featured products...'}
                />
              </div>
            ) : featuredProducts.length === 0 ? (
              <div className="yma-card col-span-full py-8 text-center text-xs text-[var(--yma-muted)] border-dashed">
                {t('noProductsAvailable', 'No products available at this time.')}
              </div>
            ) : (
              featuredProducts.map((prod) => {
                const inWishlist = isInWishlist(prod.id);
                const stockInfo = getStockStatus(prod.stock, prod.lowStockThreshold);
                const stockLabel = language === 'sw' ? stockInfo.labelSw : stockInfo.labelEn;
                return (
                  <div
                    key={prod.id}
                    className="yma-card group relative overflow-hidden shadow-xs hover:shadow-md hover:border-[var(--yma-border-strong)] transition-all duration-200 flex flex-col justify-between p-2.5 gap-2.5"
                  >
                    <div className="space-y-2">
                      <div className="h-[130px] relative overflow-hidden bg-[var(--yma-input)] rounded-[12px]">
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                          onClick={() => openProductModal(prod)}
                        />
                        <span className="yma-pill absolute top-2 left-2 px-2 py-0.5 bg-[#0D1520]/85 text-[#F6C445] backdrop-blur-md max-w-[72%] truncate text-[9px]">
                          {prod.category}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleWishlist(prod.id);
                          }}
                          className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full bg-[var(--yma-surface)]/90 backdrop-blur-md text-[var(--yma-text-secondary)] hover:text-[#F05A3E] transition-colors shadow-sm"
                          title={language === 'sw' ? 'Hifadhi kwenye vipendwa' : 'Save to favorites'}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              inWishlist ? 'fill-[#F05A3E] text-[#F05A3E]' : ''
                            }`}
                          />
                        </button>
                      </div>

                      <div className="space-y-1.5 px-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 text-[#D29F22] dark:text-[#F6C445] text-[11px] font-bold stat-number">
                            <Star className="w-3 h-3 fill-current" />
                            <span>{(prod.rating || 5).toFixed(1)}</span>
                          </div>

                          <span
                            className={`yma-pill text-[9px] px-2 py-0.5 shrink-0 border ${stockInfo.badgeBg} ${stockInfo.badgeText} ${stockInfo.badgeBorder}`}
                          >
                            {stockLabel}
                          </span>
                        </div>

                        <h3
                          onClick={() => openProductModal(prod)}
                          className="font-heading text-[13px] font-bold text-[var(--yma-text-primary)] line-clamp-2 cursor-pointer hover:text-[var(--yma-primary)] transition-colors leading-snug"
                        >
                          {prod.name}
                        </h3>

                        <span className="price-number text-[15px] font-extrabold text-[var(--yma-primary)] block">
                          TZS {prod.priceTzs.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleAddToCart(prod)}
                      disabled={prod.stock <= 0}
                      className="btn-yma-primary w-full h-9 text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>
                        {prod.stock <= 0
                          ? language === 'sw'
                            ? 'Stok Imeisha'
                            : 'Out of Stock'
                          : t('addToCart')}
                      </span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg sm:text-xl font-extrabold tracking-[-0.4px] text-[var(--yma-text-primary)]">
              {language === 'sw' ? 'Huduma Zetu za Kiufundi' : 'Engineering & Field Services'}
            </h2>

            <button
              onClick={() => setActiveTab('services')}
              className="font-heading text-xs font-bold text-[var(--yma-primary)] flex items-center gap-1 hover:underline"
            >
              <span>{language === 'sw' ? 'Tazama Zote' : 'View All'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {isServicesLoading ? (
              <div className="yma-card col-span-full py-12 text-center">
                <ConcentricSpinner
                  size="md"
                  text={language === 'sw' ? 'Inapakia huduma za kiufundi...' : 'Loading solar services...'}
                />
              </div>
            ) : featuredServices.length === 0 ? (
              <div className="yma-card col-span-full py-8 text-center text-xs text-[var(--yma-muted)] border-dashed">
                {language === 'sw' ? 'Hakuna huduma kwa sasa.' : 'No services available at this time.'}
              </div>
            ) : (
              featuredServices.map((service) => (
                <div
                  key={service.id}
                  className="yma-card p-4 shadow-xs hover:shadow-md hover:border-[var(--yma-border-strong)] transition-all flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-10 h-10 rounded-[12px] bg-[var(--yma-primary)]/15 text-[var(--yma-primary)] flex items-center justify-center">
                        <Wrench className="w-5 h-5" />
                      </div>
                      <span className="yma-pill px-2.5 py-0.5 bg-[var(--yma-input)] text-[var(--yma-text-secondary)] border border-[var(--yma-border-subtle)]">
                        {service.category}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-heading text-sm font-extrabold text-[var(--yma-text-primary)] line-clamp-1">
                        {language === 'sw' ? service.nameSw : service.name}
                      </h3>
                      <p className="text-xs text-[var(--yma-text-secondary)] line-clamp-2 mt-1 leading-relaxed">
                        {language === 'sw' ? service.descriptionSw : service.description}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--yma-border-subtle)] flex items-center justify-between gap-2">
                    <div>
                      <span className="micro-label text-[var(--yma-muted)] block text-[9px]">
                        {language === 'sw' ? 'Kuanzia' : 'From'}
                      </span>
                      <span className="price-number text-sm font-extrabold text-[var(--yma-primary)]">
                        TZS {service.basePriceTzs.toLocaleString()}
                      </span>
                    </div>

                    <button
                      onClick={() => setActiveTab('services')}
                      className="btn-yma-primary px-3.5 py-2 text-xs flex items-center gap-1"
                    >
                      <span>{language === 'sw' ? 'Omba Fundi' : 'Book'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* 5. CUSTOMER REVIEWS (Live from Firestore — zero mock reviews) */}
      <section className="yma-card p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-[var(--yma-primary)] fill-[var(--yma-primary)]" />
            <h2 className="font-heading text-base sm:text-lg font-extrabold tracking-[-0.3px] text-[var(--yma-text-primary)]">
              {t('verifiedReviews')}
            </h2>
          </div>
          {displayReviews.length > 0 && (
            <span className="yma-pill px-2.5 py-0.5 bg-[var(--yma-primary)]/15 text-[var(--yma-primary)] border border-[var(--yma-primary)]/30">
              {displayReviews.length} {language === 'sw' ? 'Maoni' : 'Reviews'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {displayReviews.length === 0 ? (
            <div className="col-span-full py-6 text-center text-xs text-[var(--yma-muted)] italic">
              {t('noReviewsYet', 'Hakuna maoni ya wateja bado.')}
            </div>
          ) : (
            displayReviews.map((rev) => {
              const isExpanded = !!expandedReviews[rev.id];
              const isLong = rev.comment.length > 100;
              const displayComment =
                !isExpanded && isLong ? `${rev.comment.slice(0, 100)}...` : rev.comment;

              return (
                <div
                  key={rev.id}
                  className="p-3.5 rounded-[16px] bg-[var(--yma-input)] border border-[var(--yma-border-subtle)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-[13px] font-bold text-[var(--yma-text-primary)]">
                      {rev.customerName}
                    </span>
                    <div className="flex gap-0.5 text-[var(--yma-primary)]">
                      {[...Array(Math.max(0, Math.min(5, Math.floor(rev.rating || 5))))].map((_, i) => (
                        <Star key={i} className="w-3 h-3 fill-current" />
                      ))}
                    </div>
                  </div>

                  <p className="text-xs text-[var(--yma-text-secondary)] leading-relaxed">
                    "{displayComment}"
                    {isLong && (
                      <button
                        onClick={() => toggleReviewExpand(rev.id)}
                        className="ml-1.5 text-[11px] text-[var(--yma-primary)] font-bold hover:underline"
                      >
                        {isExpanded
                          ? language === 'sw'
                            ? 'Funga'
                            : 'Less'
                          : language === 'sw'
                          ? 'Soma zaidi'
                          : 'More'}
                      </button>
                    )}
                  </p>

                  {rev.adminReply && (
                    <p className="text-[11px] text-[var(--yma-muted)] border-t border-[var(--yma-border-subtle)] pt-1.5">
                      <strong className="text-[var(--yma-primary)]">YMA:</strong> {rev.adminReply}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
