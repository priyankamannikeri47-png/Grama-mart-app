import React from 'react';
import { Clock, Minus, Plus } from 'lucide-react';
import { Product } from '../data/catalog';
import { GroceryImage } from './GroceryImage';

interface ProductCardProps {
  product: Product;
  qty: number;
  onAdd: (productId: number) => void;
  onDecrement: (productId: number) => void;
  onSelect?: (product: Product) => void;
}

export function ProductCard({ product, qty, onAdd, onDecrement, onSelect }: ProductCardProps) {
  const hasDiscount = product.mrp > product.price;
  const discountPct = hasDiscount ? Math.round(((product.mrp - product.price) / product.mrp) * 100) : 0;

  return (
    <article
      className="group bg-white border border-[#E8E8E8] rounded-xl p-2 flex flex-col h-full transition-shadow duration-150 hover:shadow-[0_4px_14px_rgba(0,0,0,0.06)] hover:border-[#D4D4D4]"
    >
      {/* Image area on light grey background */}
      <button
        type="button"
        onClick={() => onSelect?.(product)}
        className="relative w-full aspect-square bg-[#F7F7F7] rounded-lg overflow-hidden mb-2 flex items-center justify-center p-1.5 text-left"
      >
        <GroceryImage
          src={product.image}
          fallbackSrc={product.fallbackImage}
          alt={product.name}
          className="w-full h-full object-cover rounded-md transition-transform duration-200 group-hover:scale-[1.03]"
        />
        {hasDiscount && discountPct >= 10 && (
          <span className="absolute top-1.5 left-1.5 bg-[#0C831F] text-white text-[9px] font-bold px-1.5 py-0.5 rounded leading-tight tabular-nums">
            {discountPct}% OFF
          </span>
        )}
        {!product.stock && (
          <div className="absolute inset-0 bg-white/75 flex items-center justify-center">
            <span className="text-[10px] font-semibold text-[#666666]">Out of stock</span>
          </div>
        )}
      </button>

      {/* Delivery time badge */}
      <div className="inline-flex items-center gap-1 self-start bg-[#F5F5F5] text-[#1F1F1F] px-1.5 py-0.5 rounded text-[9px] font-bold tracking-tight mb-1.5">
        <Clock className="w-2.5 h-2.5 text-[#0C831F]" />
        <span>{product.deliveryMins} MINS</span>
      </div>

      {/* Product name (2 lines max) */}
      <h3
        onClick={() => onSelect?.(product)}
        className="text-[12.5px] font-semibold text-[#1F1F1F] leading-[1.3] line-clamp-2 min-h-[32px] mb-1 cursor-pointer hover:text-[#0C831F] transition-colors"
        style={{ fontFamily: "'Inter', sans-serif" }}
      >
        {product.name}
      </h3>

      {/* Weight / Unit */}
      <p className="text-[11px] text-[#666666] mb-2 truncate">{product.unit}</p>

      {/* Bottom row: Price + MRP + ADD / Stepper */}
      <div className="mt-auto flex items-center justify-between gap-1.5 pt-1">
        <div className="flex flex-col leading-none min-w-0">
          <span className="text-[13px] font-bold text-[#1F1F1F] tabular-nums">
            ₹{product.price}
          </span>
          {hasDiscount && (
            <span className="text-[10px] text-[#888888] line-through mt-0.5 tabular-nums">
              ₹{product.mrp}
            </span>
          )}
        </div>

        {qty === 0 ? (
          <button
            type="button"
            disabled={!product.stock}
            onClick={() => onAdd(product.id)}
            className="h-[30px] px-3 sm:px-3.5 rounded-md border border-[#0C831F] bg-white text-[#0C831F] text-[11px] font-bold tracking-wide hover:bg-[#E8F5E9] active:scale-95 transition-all shrink-0 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
          >
            ADD
          </button>
        ) : (
          <div className="h-[30px] rounded-md bg-[#0C831F] text-white flex items-center justify-between shrink-0 min-w-[68px] sm:min-w-[74px] overflow-hidden">
            <button
              type="button"
              onClick={() => onDecrement(product.id)}
              aria-label={`Remove one ${product.name}`}
              className="w-6 h-full flex items-center justify-center hover:bg-[#096818] transition-colors"
            >
              <Minus className="w-3 h-3 stroke-[2.75]" />
            </button>
            <span className="text-[11.5px] font-bold tabular-nums px-0.5">{qty}</span>
            <button
              type="button"
              onClick={() => onAdd(product.id)}
              aria-label={`Add one more ${product.name}`}
              className="w-6 h-full flex items-center justify-center hover:bg-[#096818] transition-colors"
            >
              <Plus className="w-3 h-3 stroke-[2.75]" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
