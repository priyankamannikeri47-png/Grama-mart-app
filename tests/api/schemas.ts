import { z } from 'zod';

/**
 * Shared contract constants aligned with server.ts and src/server/assistantSecurity.ts.
 */
export const API_LIMITS = {
  MAX_MESSAGE_LENGTH: 1000,
  MAX_HISTORY_ITEMS: 8,
  MAX_HISTORY_TEXT_LENGTH: 800,
  MAX_PRODUCTS_CONTEXT: 80,
  MAX_SHOPS_CONTEXT: 25,
  MAX_OFFERS_CONTEXT: 20,
  MAX_ORDERS_CONTEXT: 10,
  MAX_CART_CONTEXT: 30,
  RATE_LIMIT_MAX_REQUESTS: 25,
  HEALTH_LATENCY_BUDGET_MS: 500,
  HEALTH_MAX_PAYLOAD_BYTES: 1024,
} as const;

/**
 * Reusable primitive/enum schemas (Zod 4).
 */
export const SupportedLanguageSchema = z.enum(['en-IN', 'kn-IN', 'hi-IN']);
export const AssistantRoleSchema = z.enum(['user', 'assistant']);
export const AssistantActionTypeSchema = z.enum(['add_to_cart', 'navigate', 'filter_category']);
export const AssistantViewSchema = z.enum([
  'home',
  'products',
  'categories',
  'shops',
  'map',
  'offers',
  'orders',
  'cart',
]);

export const ApiErrorCodeSchema = z.enum([
  'INVALID_PATH',
  'INVALID_ENCODING',
  'INVALID_JSON',
  'VALIDATION_ERROR',
  'MISSING_API_KEY',
  'RATE_LIMIT',
  'TIMEOUT',
  'AUTH_ERROR',
  'NOT_FOUND',
]);

/**
 * Request payload schemas for POST /api/assistant.
 */
export const ProductSummarySchema = z
  .object({
    id: z.number().int().positive(),
    name: z.string().min(1),
    brand: z.string().min(1),
    category: z.string().min(1),
    price: z.number().nonnegative(),
    mrp: z.number().nonnegative(),
    unit: z.string().min(1),
    stock: z.boolean(),
    stockQty: z.number().int().nonnegative().optional(),
    shop: z.string().min(1),
    distanceKm: z.number().nonnegative().optional(),
  })
  .strict();

export const ShopSummarySchema = z
  .object({
    name: z.string().min(1),
    area: z.string().min(1),
    deliveryTime: z.string().min(1),
    rating: z.string().min(1),
    distanceKm: z.number().nonnegative().optional(),
    isDeliverable: z.boolean().optional(),
  })
  .strict();

export const OfferSummarySchema = z
  .object({
    code: z.string().min(1),
    title: z.string().min(1),
    discountPct: z.number().min(0).max(100),
    minOrder: z.number().nonnegative(),
    validTill: z.string().min(1).optional(),
  })
  .strict();

export const OrderSummarySchema = z
  .object({
    id: z.string().min(1),
    date: z.string().min(1),
    total: z.number().nonnegative(),
    status: z.string().min(1),
    items: z.string().min(1),
    shop: z.string().min(1),
  })
  .strict();

export const CartSummarySchema = z
  .object({
    name: z.string().min(1),
    qty: z.number().int().positive(),
    price: z.number().nonnegative(),
  })
  .strict();

export const LocationSummarySchema = z
  .object({
    city: z.string().optional(),
    locality: z.string().optional(),
    district: z.string().optional(),
    state: z.string().optional(),
  })
  .strict();

export const UserSummarySchema = z
  .object({
    name: z.string().optional(),
    role: z.string().optional(),
  })
  .strict();

export const AssistantHistoryItemSchema = z
  .object({
    role: AssistantRoleSchema,
    text: z.string().trim().min(1).max(API_LIMITS.MAX_HISTORY_TEXT_LENGTH),
  })
  .strict();

export const AssistantContextSchema = z
  .object({
    products: z.array(ProductSummarySchema).max(API_LIMITS.MAX_PRODUCTS_CONTEXT).optional(),
    shops: z.array(ShopSummarySchema).max(API_LIMITS.MAX_SHOPS_CONTEXT).optional(),
    offers: z.array(OfferSummarySchema).max(API_LIMITS.MAX_OFFERS_CONTEXT).optional(),
    orders: z.array(OrderSummarySchema).max(API_LIMITS.MAX_ORDERS_CONTEXT).optional(),
    cart: z.array(CartSummarySchema).max(API_LIMITS.MAX_CART_CONTEXT).optional(),
    location: LocationSummarySchema.optional(),
    user: UserSummarySchema.optional(),
  })
  .strict();

export const AssistantRequestSchema = z
  .object({
    message: z
      .string({ error: 'Message must be a string.' })
      .trim()
      .min(1, { error: 'Message cannot be empty.' })
      .max(API_LIMITS.MAX_MESSAGE_LENGTH, {
        error: `Message must not exceed ${API_LIMITS.MAX_MESSAGE_LENGTH} characters.`,
      }),
    language: SupportedLanguageSchema.optional(),
    history: z.array(AssistantHistoryItemSchema).max(API_LIMITS.MAX_HISTORY_ITEMS).optional(),
    context: AssistantContextSchema.optional(),
  })
  .strict();

/**
 * Response schemas.
 */
export const HealthResponseSchema = z
  .object({
    status: z.literal('ok'),
  })
  .strict();

export const AssistantActionSchema = z
  .object({
    type: AssistantActionTypeSchema,
    productId: z.number().int().positive().optional(),
    qty: z.number().int().positive().optional(),
    view: AssistantViewSchema.optional(),
    category: z.string().min(1).optional(),
  })
  .strict();

export const AssistantSuccessSchema = z
  .object({
    reply: z.string().min(1),
    recommendedProductIds: z.array(z.number().int().positive()).max(4),
    actions: z.array(AssistantActionSchema).max(4),
  })
  .strict();

/**
 * General API error contract (code is optional on 500/502 responses per server.ts).
 */
export const ApiErrorSchema = z
  .object({
    error: z.string().min(1),
    code: ApiErrorCodeSchema.optional(),
  })
  .strict();

/**
 * Stricter API error contract for endpoints guaranteed to emit a machine-readable code.
 */
export const ApiErrorWithCodeSchema = ApiErrorSchema.extend({
  code: ApiErrorCodeSchema,
});

/**
 * Shared Zod 4 validation helper returning typed data or throwing readable field-level issues.
 */
export function parseWithSchema<S extends z.ZodType>(
  schema: S,
  payload: unknown,
  label: string
): { success: boolean; data?: z.output<S>; message: string } {
  const result = schema.safeParse(payload);
  if (result.success) {
    return { success: true, data: result.data, message: `${label} matched schema.` };
  }
  const formatted = result.error.issues
    .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
    .join('; ');
  return { success: false, message: `${label} schema validation failed -> ${formatted}` };
}

export type SupportedLanguage = z.infer<typeof SupportedLanguageSchema>;
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;
export type AssistantRequest = z.infer<typeof AssistantRequestSchema>;
export type AssistantSuccess = z.infer<typeof AssistantSuccessSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
