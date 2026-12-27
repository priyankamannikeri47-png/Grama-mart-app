import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft, ChevronRight, Tag, Sparkles, Sun, Snowflake,
  Heart, Star, Moon, Flame, Flower2, Wheat, Crown, Gift, Check,
} from 'lucide-react';
import { FestivalCampaign } from '../data/festivalCalendar';
import { Product } from '../data/catalog';
import { GroceryImage } from './GroceryImage';
import { ProductCard } from './ProductCard';

interface FestivalBannerCarouselProps {
  campaigns: FestivalCampaign[];
  isFallback: boolean;
  products: Product[];
  getItemQty: (id: number) => number;
  onAddToCart: (id: number) => void;
  onDecrementCart: (id: number) => void;
  onSelectProduct: (product: Product) => void;
  onShopCategory: (category: string) => void;
  onApplyPromo: (code: string) => void;
}

function MotifIcon({ motif, color }: { motif: FestivalCampaign['motif']; color: string }) {
  const cls = 'w-4 h-4 shrink-0';
  const style = { color };
  switch (motif) {
    case 'snowflake': return <Snowflake className={cls} style={style} />;
    case 'heart': return <Heart className={cls} style={style} />;
    case 'diya': return <Flame className={cls} style={style} />;
    case 'crescent': return <Moon className={cls} style={style} />;
    case 'sun':
    case 'kite': return <Sun className={cls} style={style} />;
    case 'flower':
    case 'mango': return <Flower2 className={cls} style={style} />;
    case 'wheat': return <Wheat className={cls} style={style} />;
    case 'crown':
    case 'ganesha': return <Crown className={cls} style={style} />;
    case 'coin':
    case 'chariot': return <Gift className={cls} style={style} />;
    case 'tricolor':
    case 'star': return <Star className={cls} style={style} />;
    default: return <Sparkles className={cls} style={style} />;
  }
}

export function FestivalBannerCarousel({
  campaigns,
  isFallback,
  products,
  getItemQty,
  onAddToCart,
  onDecrementCart,
  onSelectProduct,
  onShopCategory,
  onApplyPromo,
}: FestivalBannerCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');

  const safeLength = Math.max(1, campaigns.length);
  const currentIdx = activeIndex % safeLength;
  const currentBanner = campaigns[currentIdx];

  useEffect(() => {
    setActiveIndex(0);
  }, [campaigns.length, campaigns[0]?.id]);

  // Smooth auto-sliding when multiple festival banners are active
  useEffect(() => {
    if (safeLength <= 1 || paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % safeLength);
    }, 5200);
    return () => clearInterval(timer);
  }, [safeLength, paused]);

  const relevantProducts = useMemo(() => {
    if (!currentBanner) return [];
    const kws = (currentBanner.keywords || []).map((k) => k.toLowerCase());
    const matched = products.filter((p) => {
      const nameL = p.name.toLowerCase();
      return (
        p.category === currentBanner.targetCategory ||
        kws.some((k) => nameL.includes(k))
      );
    });
    return (matched.length > 0 ? matched : products).slice(0, 7);
  }, [currentBanner, products]);

  if (!currentBanner) return null;

  const handlePromoClick = (code: string) => {
    onApplyPromo(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1800);
  };

  return (
    <section
      className="space-y-3"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Main Responsive Festival Banner */}
      <div
        className="relative rounded-2xl overflow-hidden text-white transition-all duration-500"
        style={{ background: currentBanner.bgGradient }}
      >
        {/* Subtle decorative geometric shapes (zero overlap with text) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full opacity-15"
          style={{ backgroundColor: currentBanner.accentColor }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 left-1/3 w-36 h-36 rounded-full opacity-10"
          style={{ backgroundColor: '#FFFFFF' }}
        />

        <div className="relative z-10 px-4 py-4 sm:px-6 sm:py-5 md:px-7 md:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Left Content */}
          <div className="max-w-xl min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase" style={{ color: currentBanner.accentColor }}>
                <MotifIcon motif={currentBanner.motif} color={currentBanner.accentColor} />
                {currentBanner.badge}
              </span>
              {currentBanner.discountLabel && (
                <>
                  <span className="text-white/50 text-[11px]" aria-hidden="true">·</span>
                  <span className="text-[11px] font-bold text-white/95">
                    {currentBanner.discountLabel}
                  </span>
                </>
              )}
              {!isFallback && (
                <>
                  <span className="text-white/50 text-[11px]" aria-hidden="true">·</span>
                  <span className="text-[10.5px] font-medium text-white/85 tabular-nums">
                    Valid till {currentBanner.endDate}
                  </span>
                </>
              )}
            </div>

            <h2
              className="text-[20px] sm:text-[24px] md:text-[26px] font-extrabold text-white leading-tight tracking-tight"
              style={{ fontFamily: "'Poppins', sans-serif" }}
            >
              {currentBanner.name}
            </h2>

            <p className="text-[12.5px] sm:text-[13.5px] text-white/90 mt-1 leading-relaxed">
              {currentBanner.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 mt-3.5">
              <button
                type="button"
                onClick={() => onShopCategory(currentBanner.targetCategory)}
                className="h-9 px-4 rounded-lg bg-white text-[#1F1F1F] hover:bg-[#F5F5F5] text-[12.5px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                Shop {currentBanner.targetCategory}
                <ChevronRight className="w-3.5 h-3.5 text-[#0C831F]" />
              </button>

              {currentBanner.promoCode && (
                <button
                  type="button"
                  onClick={() => handlePromoClick(currentBanner.promoCode)}
                  className="h-9 px-3 rounded-lg bg-black/20 hover:bg-black/30 border border-white/30 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {copiedCode === currentBanner.promoCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#86EFAC]" />
                      Code copied: {currentBanner.promoCode}
                    </>
                  ) : (
                    <>
                      <Tag className="w-3.5 h-3.5" style={{ color: currentBanner.accentColor }} />
                      Code: <strong className="tracking-wide">{currentBanner.promoCode}</strong>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Right Product Image Thumbnail */}
          <div className="hidden sm:flex items-center justify-center shrink-0">
            <div className="w-28 h-28 md:w-36 md:h-32 rounded-xl overflow-hidden bg-white/15 border border-white/25 p-1">
              <GroceryImage
                src={currentBanner.image}
                fallbackSrc={currentBanner.image}
                alt={currentBanner.name}
                className="w-full h-full object-cover rounded-lg"
              />
            </div>
          </div>
        </div>

        {/* Manual Navigation Arrows when multiple banners are active */}
        {safeLength > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev - 1 + safeLength) % safeLength)}
              aria-label="Previous festival banner"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => (prev + 1) % safeLength)}
              aria-label="Next festival banner"
              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Indicator Dots */}
        {safeLength > 1 && (
          <div className="relative z-20 pb-2.5 flex items-center justify-center gap-1.5">
            {campaigns.map((camp, idx) => (
              <button
                key={camp.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Show ${camp.name}`}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === currentIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Relevant Festival Grocery Products Row (when a real festival is active) */}
      {!isFallback && relevantProducts.length > 0 && (
        <div className="pt-1">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-[15px] sm:text-[16px] font-bold text-[#1F1F1F]">
              {currentBanner.name.split(' ')[0]} Essentials &amp; Picks
            </h3>
            <button
              type="button"
              onClick={() => onShopCategory(currentBanner.targetCategory)}
              className="text-[12.5px] font-semibold text-[#0C831F] hover:text-[#096818] inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              see all
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3">
            {relevantProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                qty={getItemQty(product.id)}
                onAdd={onAddToCart}
                onDecrement={onDecrementCart}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
