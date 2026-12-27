import { CATEGORY_IMAGES } from './catalog';

export interface FestivalSchedule {
  year: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface FestivalCampaign {
  id: string;
  name: string;
  badge: string;
  subtitle: string;
  promoCode: string;
  discountLabel: string;
  targetCategory: string;
  keywords: string[];
  bgGradient: string;
  accentColor: string;
  image: string;
  priority: number; // Higher = shown first when overlapping
  active: boolean;
  manualOverride: boolean;
  startDate: string; // Active/primary YYYY-MM-DD
  endDate: string;   // Active/primary YYYY-MM-DD
  schedules: FestivalSchedule[];
  motif: 'sun' | 'tricolor' | 'heart' | 'trishul' | 'splash' | 'mango' | 'crescent' | 'wheat' | 'coin' | 'flower' | 'chariot' | 'diya' | 'kite' | 'star' | 'snowflake' | 'sparkle' | 'ganesha' | 'crown';
  isDefault?: boolean;
  isCustom?: boolean;
}

export interface ISTDateInfo {
  dateStr: string; // YYYY-MM-DD
  year: number;
  month: number;
  day: number;
  displayDate: string;
}

/**
 * Returns the current date strictly in Asia/Kolkata (IST) timezone.
 */
export function getCurrentISTDate(now: Date = new Date()): ISTDateInfo {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = Number(parts.find((p) => p.type === 'year')?.value || now.getFullYear());
  const month = Number(parts.find((p) => p.type === 'month')?.value || now.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === 'day')?.value || now.getDate());

  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const displayDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);

  return { dateStr, year, month, day, displayDate };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function makeDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/**
 * Dynamically calculates Mother's Day (2nd Sunday of May) for any given year.
 */
export function getMothersDayDate(year: number): { startDate: string; endDate: string } {
  const mayFirst = new Date(Date.UTC(year, 4, 1));
  const dayOfWeek = mayFirst.getUTCDay(); // 0 = Sunday
  const firstSunday = dayOfWeek === 0 ? 1 : 8 - dayOfWeek;
  const secondSunday = firstSunday + 7;
  return {
    startDate: makeDate(year, 5, Math.max(1, secondSunday - 3)),
    endDate: makeDate(year, 5, secondSunday + 1),
  };
}

/**
 * Generates multi-year schedule entries for fixed solar/gregorian dates across any year window.
 */
function fixedSchedules(
  startMonth: number,
  startDay: number,
  endMonth: number,
  endDay: number,
  years: number[] = [2025, 2026, 2027, 2028, 2029]
): FestivalSchedule[] {
  return years.map((y) => ({
    year: y,
    startDate: makeDate(y, startMonth, startDay),
    endDate: makeDate(endMonth < startMonth ? y + 1 : y, endMonth, endDay),
  }));
}

/**
 * Picks the most relevant schedule window (active now, or nearest upcoming, or latest)
 * so top-level startDate/endDate stay accurate across years.
 */
export function getScheduleForDate(
  schedules: FestivalSchedule[],
  refDateStr: string
): { startDate: string; endDate: string } | null {
  if (!schedules || schedules.length === 0) return null;
  const activeMatch = schedules.find((s) => refDateStr >= s.startDate && refDateStr <= s.endDate);
  if (activeMatch) return { startDate: activeMatch.startDate, endDate: activeMatch.endDate };

  const upcoming = [...schedules]
    .filter((s) => s.startDate > refDateStr)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (upcoming.length > 0) return { startDate: upcoming[0].startDate, endDate: upcoming[0].endDate };

  const sortedDesc = [...schedules].sort((a, b) => b.endDate.localeCompare(a.endDate));
  return { startDate: sortedDesc[0].startDate, endDate: sortedDesc[0].endDate };
}

export const FESTIVAL_THEME_PRESETS = [
  { label: 'Saffron Festive', bgGradient: 'linear-gradient(125deg, #D97706 0%, #B45309 60%, #92400E 100%)', accentColor: '#FEF08A' },
  { label: 'Emerald Fresh', bgGradient: 'linear-gradient(125deg, #0C831F 0%, #15803D 60%, #166534 100%)', accentColor: '#BBF7D0' },
  { label: 'Royal Indigo', bgGradient: 'linear-gradient(125deg, #1E3A8A 0%, #1D4ED8 60%, #3B82F6 100%)', accentColor: '#DBEAFE' },
  { label: 'Rose Celebration', bgGradient: 'linear-gradient(125deg, #BE123C 0%, #E11D48 60%, #F43F5E 100%)', accentColor: '#FFE4E6' },
  { label: 'Marigold Diwali', bgGradient: 'linear-gradient(125deg, #9A3412 0%, #C2410C 55%, #D97706 100%)', accentColor: '#FDE68A' },
  { label: 'Holi Violet', bgGradient: 'linear-gradient(125deg, #7E22CE 0%, #C026D3 55%, #EA580C 100%)', accentColor: '#FAE8FF' },
  { label: 'Christmas Pine', bgGradient: 'linear-gradient(125deg, #14532D 0%, #166534 55%, #991B1B 100%)', accentColor: '#FEE2E2' },
  { label: 'Midnight Gold', bgGradient: 'linear-gradient(125deg, #0F172A 0%, #1E293B 60%, #334155 100%)', accentColor: '#F8CB46' },
  { label: 'Tricolor Pride', bgGradient: 'linear-gradient(125deg, #EA580C 0%, #0F766E 55%, #0C831F 100%)', accentColor: '#FEF3C7' },
];

export const DEFAULT_PROMO_BANNER: FestivalCampaign = {
  id: 'default-grama-mart',
  name: 'Fresh Groceries in 10 Minutes',
  badge: 'Grama Mart Special',
  subtitle: 'Shop daily staples, farm vegetables, dairy & snacks from trusted local stores in Gokak.',
  promoCode: 'FRESH10',
  discountLabel: 'Up to 30% OFF',
  targetCategory: 'Vegetables',
  keywords: ['milk', 'rice', 'tomato', 'onion', 'atta'],
  bgGradient: 'linear-gradient(125deg, #0C831F 0%, #15803D 60%, #0A5C17 100%)',
  accentColor: '#F8CB46',
  image: CATEGORY_IMAGES.vegetables,
  priority: 0,
  active: true,
  manualOverride: false,
  startDate: '2025-01-01',
  endDate: '2099-12-31',
  schedules: [],
  motif: 'sparkle',
  isDefault: true,
};

/**
 * Full maintained multi-year Indian festival calendar (2025–2029) covering all 22 requested festivals.
 */
export function buildDefaultFestivalCampaigns(referenceDateStr?: string): FestivalCampaign[] {
  const ref = referenceDateStr || getCurrentISTDate().dateStr;
  const dynamicYears = [2025, 2026, 2027, 2028, 2029];

  const raw: Omit<FestivalCampaign, 'startDate' | 'endDate'>[] = [
    {
      id: 'makar-sankranti',
      name: 'Makar Sankranti Specials',
      badge: 'Harvest Festival',
      subtitle: 'Til-gul, jaggery, sugarcane, fresh peanuts & sesame staples delivered in 10 mins.',
      promoCode: 'SANKRANTI15',
      discountLabel: 'Up to 25% OFF',
      targetCategory: 'Atta & Rice',
      keywords: ['sugar', 'oil', 'dal', 'rice'],
      bgGradient: 'linear-gradient(125deg, #D97706 0%, #EA580C 60%, #B45309 100%)',
      accentColor: '#FEF08A',
      image: CATEGORY_IMAGES.grains,
      priority: 90,
      active: true,
      manualOverride: false,
      schedules: fixedSchedules(1, 11, 1, 15, dynamicYears),
      motif: 'kite',
    },
    {
      id: 'republic-day',
      name: 'Republic Day Mega Sale',
      badge: '26 January',
      subtitle: 'Celebrate the spirit of India with savings on rice, pulses, snacks & daily essentials.',
      promoCode: 'REPUBLIC26',
      discountLabel: 'Flat 26% OFF',
      targetCategory: 'Atta & Rice',
      keywords: ['rice', 'atta', 'tea', 'biscuits'],
      bgGradient: 'linear-gradient(125deg, #EA580C 0%, #15803D 100%)',
      accentColor: '#FEF3C7',
      image: CATEGORY_IMAGES.grains,
      priority: 85,
      active: true,
      manualOverride: false,
      schedules: fixedSchedules(1, 24, 1, 27, dynamicYears),
      motif: 'tricolor',
    },
    {
      id: 'valentines-day',
      name: "Valentine's Treats & Gifts",
      badge: '14 February',
      subtitle: 'Chocolates, cookies, fresh strawberries, apples & sweet snacks delivered quickly.',
      promoCode: 'LOVE14',
      discountLabel: 'Up to 20% OFF',
      targetCategory: 'Snacks',
      keywords: ['chocolate', 'cookies', 'apple', 'juice'],
      bgGradient: 'linear-gradient(125deg, #BE123C 0%, #E11D48 65%, #FB7185 100%)',
      accentColor: '#FFE4E6',
      image: CATEGORY_IMAGES.snacks,
      priority: 70,
      active: true,
      manualOverride: false,
      schedules: fixedSchedules(2, 11, 2, 15, dynamicYears),
      motif: 'heart',
    },
    {
      id: 'maha-shivaratri',
      name: 'Maha Shivaratri Essentials',
      badge: 'Sacred Fasting',
      subtitle: 'Fresh fruits, pure cow milk, curd, dry fruits & fasting essentials from local stores.',
      promoCode: 'SHIV15',
      discountLabel: 'Up to 20% OFF',
      targetCategory: 'Fruits',
      keywords: ['milk', 'banana', 'apple', 'curd'],
      bgGradient: 'linear-gradient(125deg, #1E1B4B 0%, #3730A3 60%, #4F46E5 100%)',
      accentColor: '#E0E7FF',
      image: CATEGORY_IMAGES.fruits,
      priority: 88,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-02-24', endDate: '2025-02-27' },
        { year: 2026, startDate: '2026-02-13', endDate: '2026-02-16' },
        { year: 2027, startDate: '2027-03-04', endDate: '2027-03-07' },
        { year: 2028, startDate: '2028-02-21', endDate: '2028-02-24' },
      ],
      motif: 'trishul',
    },
    {
      id: 'holi',
      name: 'Holi Color & Festive Mart',
      badge: 'Festival of Colors',
      subtitle: 'Refreshing juices, snacks, sweets, pure milk, curd & festive party munchies.',
      promoCode: 'HOLI20',
      discountLabel: 'Up to 30% OFF',
      targetCategory: 'Snacks',
      keywords: ['juice', 'chips', 'milk', 'sugar'],
      bgGradient: 'linear-gradient(125deg, #7E22CE 0%, #DB2777 55%, #EA580C 100%)',
      accentColor: '#FEF08A',
      image: CATEGORY_IMAGES.snacks,
      priority: 92,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-03-11', endDate: '2025-03-15' },
        { year: 2026, startDate: '2026-03-01', endDate: '2026-03-05' },
        { year: 2027, startDate: '2027-03-19', endDate: '2027-03-23' },
        { year: 2028, startDate: '2028-03-08', endDate: '2028-03-12' },
      ],
      motif: 'splash',
    },
    {
      id: 'ugadi',
      name: 'Ugadi Habba Celebration',
      badge: 'Kannada New Year',
      subtitle: 'Fresh fruits, jaggery, rice, dal, oil & traditional Holige ingredients in Gokak.',
      promoCode: 'UGADI20',
      discountLabel: 'Up to 25% OFF',
      targetCategory: 'Atta & Rice',
      keywords: ['dal', 'rice', 'sugar', 'banana'],
      bgGradient: 'linear-gradient(125deg, #0C831F 0%, #65A30D 60%, #CA8A04 100%)',
      accentColor: '#FEF9C3',
      image: CATEGORY_IMAGES.fruits,
      priority: 96,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-03-27', endDate: '2025-03-31' },
        { year: 2026, startDate: '2026-03-16', endDate: '2026-03-21' },
        { year: 2027, startDate: '2027-04-04', endDate: '2027-04-09' },
        { year: 2028, startDate: '2028-03-23', endDate: '2028-03-28' },
      ],
      motif: 'mango',
    },
    {
      id: 'ramzan-eid',
      name: 'Ramzan & Eid Mubarak Store',
      badge: 'Eid Specials',
      subtitle: 'Basmati rice, pure milk, paneer, sugar, oils & sweet feast essentials in 10 mins.',
      promoCode: 'EIDMUBARAK',
      discountLabel: 'Up to 25% OFF',
      targetCategory: 'Atta & Rice',
      keywords: ['basmati', 'milk', 'sugar', 'oil'],
      bgGradient: 'linear-gradient(125deg, #065F46 0%, #047857 60%, #0F766E 100%)',
      accentColor: '#FDE68A',
      image: CATEGORY_IMAGES.grains,
      priority: 95,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-03-28', endDate: '2025-04-02' },
        { year: 2026, startDate: '2026-03-17', endDate: '2026-03-22' },
        { year: 2027, startDate: '2027-03-07', endDate: '2027-03-12' },
        { year: 2028, startDate: '2028-02-24', endDate: '2028-02-29' },
      ],
      motif: 'crescent',
    },
    {
      id: 'gudi-padwa',
      name: 'Gudi Padwa Festive Deals',
      badge: 'Auspicious New Year',
      subtitle: 'Celebrate with pure ghee, sweets, fresh fruits, rice & festive kitchen staples.',
      promoCode: 'PADWA15',
      discountLabel: 'Up to 20% OFF',
      targetCategory: 'Dairy & Bread',
      keywords: ['milk', 'sugar', 'dal', 'apple'],
      bgGradient: 'linear-gradient(125deg, #C2410C 0%, #D97706 65%, #EA580C 100%)',
      accentColor: '#FEF3C7',
      image: CATEGORY_IMAGES.fruits,
      priority: 82,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-03-28', endDate: '2025-03-31' },
        { year: 2026, startDate: '2026-03-17', endDate: '2026-03-20' },
        { year: 2027, startDate: '2027-04-05', endDate: '2027-04-08' },
        { year: 2028, startDate: '2028-03-24', endDate: '2028-03-27' },
      ],
      motif: 'flower',
    },
    {
      id: 'baisakhi',
      name: 'Baisakhi Harvest Offers',
      badge: 'Harvest Season',
      subtitle: 'Fresh wheat atta, basmati rice, pure milk, curd & Punjabi kitchen staples.',
      promoCode: 'BAISAKHI15',
      discountLabel: 'Up to 20% OFF',
      targetCategory: 'Atta & Rice',
      keywords: ['atta', 'rice', 'curd', 'butter'],
      bgGradient: 'linear-gradient(125deg, #B45309 0%, #D97706 60%, #F59E0B 100%)',
      accentColor: '#FFFBEB',
      image: CATEGORY_IMAGES.grains,
      priority: 78,
      active: true,
      manualOverride: false,
      schedules: fixedSchedules(4, 11, 4, 15, dynamicYears),
      motif: 'wheat',
    },
    {
      id: 'akshaya-tritiya',
      name: 'Akshaya Tritiya Abundance',
      badge: 'Auspicious Day',
      subtitle: 'Stock your kitchen with pure oils, unpolished dals, rice & fresh fruits.',
      promoCode: 'AKSHAYA15',
      discountLabel: 'Up to 20% OFF',
      targetCategory: 'Atta & Rice',
      keywords: ['oil', 'dal', 'rice', 'milk'],
      bgGradient: 'linear-gradient(125deg, #92400E 0%, #B45309 55%, #D97706 100%)',
      accentColor: '#FDE68A',
      image: CATEGORY_IMAGES.grains,
      priority: 80,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-04-28', endDate: '2025-05-01' },
        { year: 2026, startDate: '2026-04-17', endDate: '2026-04-21' },
        { year: 2027, startDate: '2027-05-07', endDate: '2027-05-11' },
        { year: 2028, startDate: '2028-04-25', endDate: '2028-04-29' },
      ],
      motif: 'coin',
    },
    {
      id: 'mothers-day',
      name: "Mother's Day Special Care",
      badge: 'For Every Mom',
      subtitle: 'Fresh fruit baskets, tea, coffee, cookies & gentle personal care delivered fast.',
      promoCode: 'MOMLOVE',
      discountLabel: 'Up to 20% OFF',
      targetCategory: 'Personal Care',
      keywords: ['tea', 'coffee', 'apple', 'soap'],
      bgGradient: 'linear-gradient(125deg, #9D174D 0%, #DB2777 65%, #EC4899 100%)',
      accentColor: '#FCE7F3',
      image: CATEGORY_IMAGES.household,
      priority: 76,
      active: true,
      manualOverride: false,
      schedules: dynamicYears.map((y) => ({ year: y, ...getMothersDayDate(y) })),
      motif: 'heart',
    },
    {
      id: 'rath-yatra',
      name: 'Rath Yatra Festive Picks',
      badge: 'Sacred Celebration',
      subtitle: 'Sweet treats, fresh fruits, rice, lentils & daily pooja household essentials.',
      promoCode: 'RATH15',
      discountLabel: 'Up to 15% OFF',
      targetCategory: 'Fruits',
      keywords: ['banana', 'apple', 'rice', 'sugar'],
      bgGradient: 'linear-gradient(125deg, #9A3412 0%, #EA580C 60%, #D97706 100%)',
      accentColor: '#FFEDD5',
      image: CATEGORY_IMAGES.fruits,
      priority: 74,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-06-25', endDate: '2025-06-29' },
        { year: 2026, startDate: '2026-07-14', endDate: '2026-07-18' },
        { year: 2027, startDate: '2027-07-03', endDate: '2027-07-07' },
        { year: 2028, startDate: '2028-06-22', endDate: '2028-06-26' },
      ],
      motif: 'chariot',
    },
    {
      id: 'guru-purnima',
      name: 'Guru Purnima Offerings',
      badge: 'Full Moon Gratitude',
      subtitle: 'Pure milk, fresh fruits, sweets & wholesome grains delivered to your doorstep.',
      promoCode: 'GURU10',
      discountLabel: 'Up to 15% OFF',
      targetCategory: 'Fruits',
      keywords: ['milk', 'banana', 'orange', 'sugar'],
      bgGradient: 'linear-gradient(125deg, #4338CA 0%, #6D28D9 60%, #7C3AED 100%)',
      accentColor: '#EDE9FE',
      image: CATEGORY_IMAGES.dairy,
      priority: 72,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-07-08', endDate: '2025-07-11' },
        { year: 2026, startDate: '2026-07-27', endDate: '2026-07-30' },
        { year: 2027, startDate: '2027-07-16', endDate: '2027-07-19' },
        { year: 2028, startDate: '2028-07-05', endDate: '2028-07-08' },
      ],
      motif: 'flower',
    },
    {
      id: 'independence-day',
      name: 'Independence Day Freedom Sale',
      badge: '15 August',
      subtitle: 'Big savings on atta, rice, oil, fresh vegetables & home essentials across Gokak.',
      promoCode: 'AZADI15',
      discountLabel: 'Up to 35% OFF',
      targetCategory: 'Vegetables',
      keywords: ['rice', 'oil', 'tomato', 'onion'],
      bgGradient: 'linear-gradient(125deg, #EA580C 0%, #0C831F 100%)',
      accentColor: '#FEF3C7',
      image: CATEGORY_IMAGES.vegetables,
      priority: 91,
      active: true,
      manualOverride: false,
      schedules: fixedSchedules(8, 12, 8, 16, dynamicYears),
      motif: 'tricolor',
    },
    {
      id: 'raksha-bandhan',
      name: 'Raksha Bandhan Sweet Hamper',
      badge: 'Sibling Celebration',
      subtitle: 'Cookies, chocolates, fruit packs, snacks & festive juices delivered in 10 mins.',
      promoCode: 'RAKHI20',
      discountLabel: 'Up to 25% OFF',
      targetCategory: 'Snacks',
      keywords: ['cookies', 'chocolate', 'juice', 'apple'],
      bgGradient: 'linear-gradient(125deg, #BE185D 0%, #9D174D 55%, #B45309 100%)',
      accentColor: '#FDE68A',
      image: CATEGORY_IMAGES.snacks,
      priority: 89,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-08-06', endDate: '2025-08-10' },
        { year: 2026, startDate: '2026-08-25', endDate: '2026-08-29' },
        { year: 2027, startDate: '2027-08-14', endDate: '2027-08-18' },
        { year: 2028, startDate: '2028-08-02', endDate: '2028-08-06' },
      ],
      motif: 'flower',
    },
    {
      id: 'krishna-janmashtami',
      name: 'Krishna Janmashtami Specials',
      badge: 'Butter & Milk Feast',
      subtitle: 'Fresh Amul butter, Nandini milk, curd, paneer & festive fruits in 10 minutes.',
      promoCode: 'KANHA15',
      discountLabel: 'Up to 20% OFF',
      targetCategory: 'Dairy & Bread',
      keywords: ['butter', 'milk', 'curd', 'paneer'],
      bgGradient: 'linear-gradient(125deg, #1E3A8A 0%, #1D4ED8 60%, #0284C7 100%)',
      accentColor: '#FEF08A',
      image: CATEGORY_IMAGES.dairy,
      priority: 87,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-08-14', endDate: '2025-08-17' },
        { year: 2026, startDate: '2026-09-02', endDate: '2026-09-05' },
        { year: 2027, startDate: '2027-08-23', endDate: '2027-08-26' },
        { year: 2028, startDate: '2028-08-10', endDate: '2028-08-13' },
      ],
      motif: 'crown',
    },
    {
      id: 'ganesh-chaturthi',
      name: 'Ganesh Chaturthi Habba Mart',
      badge: 'Ganpati Bappa Morya',
      subtitle: 'Fresh fruits, modak flour, sugar, milk & household essentials delivered quickly.',
      promoCode: 'GANPATI25',
      discountLabel: 'Up to 30% OFF',
      targetCategory: 'Fruits',
      keywords: ['banana', 'apple', 'milk', 'sugar'],
      bgGradient: 'linear-gradient(125deg, #B91C1C 0%, #EA580C 60%, #D97706 100%)',
      accentColor: '#FEF08A',
      image: CATEGORY_IMAGES.fruits,
      priority: 98,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-08-24', endDate: '2025-09-06' },
        { year: 2026, startDate: '2026-09-11', endDate: '2026-09-24' },
        { year: 2027, startDate: '2027-09-01', endDate: '2027-09-14' },
        { year: 2028, startDate: '2028-08-20', endDate: '2028-09-02' },
      ],
      motif: 'ganesha',
    },
    {
      id: 'navratri',
      name: 'Navratri Fasting & Feast',
      badge: '9 Nights of Joy',
      subtitle: 'Fresh fruits, pure dairy, cooking oils & traditional snacks ready in 10 mins.',
      promoCode: 'NAVRATRI20',
      discountLabel: 'Up to 25% OFF',
      targetCategory: 'Fruits',
      keywords: ['apple', 'orange', 'milk', 'curd'],
      bgGradient: 'linear-gradient(125deg, #9A3412 0%, #BE185D 60%, #7E22CE 100%)',
      accentColor: '#FDE68A',
      image: CATEGORY_IMAGES.fruits,
      priority: 93,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-09-22', endDate: '2025-10-01' },
        { year: 2026, startDate: '2026-10-11', endDate: '2026-10-19' },
        { year: 2027, startDate: '2027-09-30', endDate: '2027-10-08' },
        { year: 2028, startDate: '2028-09-19', endDate: '2028-09-27' },
      ],
      motif: 'diya',
    },
    {
      id: 'dasara',
      name: 'Dasara & Vijayadashami Sale',
      badge: 'Mysuru Dasara Vibe',
      subtitle: 'Celebrate victory with discounts on rice, dal, sweets, snacks & home cleaners.',
      promoCode: 'DASARA25',
      discountLabel: 'Up to 30% OFF',
      targetCategory: 'Household',
      keywords: ['rice', 'oil', 'detergent', 'soap'],
      bgGradient: 'linear-gradient(125deg, #991B1B 0%, #B45309 65%, #D97706 100%)',
      accentColor: '#FEF08A',
      image: CATEGORY_IMAGES.grains,
      priority: 94,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-10-01', endDate: '2025-10-04' },
        { year: 2026, startDate: '2026-10-19', endDate: '2026-10-22' },
        { year: 2027, startDate: '2027-10-08', endDate: '2027-10-11' },
        { year: 2028, startDate: '2028-09-27', endDate: '2028-09-30' },
      ],
      motif: 'sun',
    },
    {
      id: 'diwali',
      name: 'Diwali Festival of Lights',
      badge: 'Grand Diwali Sale',
      subtitle: 'Huge savings on dry fruits, cooking oil, sugar, snacks, cleaning & festive packs.',
      promoCode: 'DIWALI30',
      discountLabel: 'Up to 40% OFF',
      targetCategory: 'Snacks',
      keywords: ['oil', 'sugar', 'cookies', 'detergent'],
      bgGradient: 'linear-gradient(125deg, #7C2D12 0%, #C2410C 50%, #D97706 100%)',
      accentColor: '#FEF08A',
      image: CATEGORY_IMAGES.snacks,
      priority: 100,
      active: true,
      manualOverride: false,
      schedules: [
        { year: 2025, startDate: '2025-10-15', endDate: '2025-10-23' },
        { year: 2026, startDate: '2026-11-03', endDate: '2026-11-11' },
        { year: 2027, startDate: '2027-10-24', endDate: '2027-11-01' },
        { year: 2028, startDate: '2028-10-12', endDate: '2028-10-20' },
      ],
      motif: 'diya',
    },
    {
      id: 'christmas',
      name: 'Christmas Bakery & Joy Sale',
      badge: 'Merry Christmas',
      subtitle: 'Fresh bread, cookies, butter, eggs, juices & festive home supplies in 10 mins.',
      promoCode: 'XMAS25',
      discountLabel: 'Up to 25% OFF',
      targetCategory: 'Dairy & Bread',
      keywords: ['bread', 'butter', 'cookies', 'eggs'],
      bgGradient: 'linear-gradient(125deg, #14532D 0%, #166534 55%, #991B1B 100%)',
      accentColor: '#FEE2E2',
      image: CATEGORY_IMAGES.dairy,
      priority: 95,
      active: true,
      manualOverride: false,
      schedules: fixedSchedules(12, 20, 12, 27, dynamicYears),
      motif: 'snowflake',
    },
    {
      id: 'new-year',
      name: 'Happy New Year Fresh Savings',
      badge: 'Welcome New Year',
      subtitle: 'Party chips, juices, tea, snacks & fresh morning groceries delivered in 10 minutes.',
      promoCode: 'NEWYEAR20',
      discountLabel: 'Up to 30% OFF',
      targetCategory: 'Snacks',
      keywords: ['chips', 'juice', 'cookies', 'milk'],
      bgGradient: 'linear-gradient(125deg, #0F172A 0%, #1E293B 55%, #0C831F 100%)',
      accentColor: '#F8CB46',
      image: CATEGORY_IMAGES.snacks,
      priority: 97,
      active: true,
      manualOverride: false,
      schedules: fixedSchedules(12, 27, 1, 3, [2025, 2026, 2027, 2028]),
      motif: 'sparkle',
    },
  ];

  return raw.map((fest) => {
    const resolved = getScheduleForDate(fest.schedules, ref) || {
      startDate: fest.schedules[0]?.startDate || `${getCurrentISTDate().year}-01-01`,
      endDate: fest.schedules[0]?.endDate || `${getCurrentISTDate().year}-01-05`,
    };
    return {
      ...fest,
      startDate: resolved.startDate,
      endDate: resolved.endDate,
    };
  });
}

/**
 * Evaluates whether a campaign is active, upcoming, expired, inactive, or manually overridden
 * for a given YYYY-MM-DD date in Asia/Kolkata timezone.
 */
export function getCampaignStatus(
  campaign: FestivalCampaign,
  refDateStr: string
): 'override' | 'active' | 'upcoming' | 'expired' | 'inactive' {
  if (!campaign.active) return 'inactive';
  if (campaign.manualOverride) return 'override';

  const matchingSchedule = campaign.schedules?.find(
    (s) => refDateStr >= s.startDate && refDateStr <= s.endDate
  );
  if (matchingSchedule) return 'active';
  if (refDateStr >= campaign.startDate && refDateStr <= campaign.endDate) return 'active';

  const hasFutureSchedule =
    (campaign.schedules || []).some((s) => s.startDate > refDateStr) ||
    campaign.startDate > refDateStr;
  if (hasFutureSchedule) return 'upcoming';

  return 'expired';
}

/**
 * Returns active, non-expired festival campaigns for the given IST date,
 * sorted by priority (highest first). If a campaign has manualOverride=true,
 * it is prioritized at the front. Never returns expired campaigns unless overridden.
 */
export function resolveActiveCampaigns(
  campaigns: FestivalCampaign[],
  refDateStr: string
): { campaigns: FestivalCampaign[]; isOverrideMode: boolean; isFallback: boolean } {
  const overridden = campaigns
    .filter((c) => c.active && c.manualOverride)
    .sort((a, b) => b.priority - a.priority);

  const scheduledActive = campaigns
    .filter((c) => {
      if (!c.active || c.manualOverride) return false;
      const status = getCampaignStatus(c, refDateStr);
      return status === 'active';
    })
    .map((c) => {
      const matched = c.schedules?.find((s) => refDateStr >= s.startDate && refDateStr <= s.endDate);
      return matched ? { ...c, startDate: matched.startDate, endDate: matched.endDate } : c;
    })
    .sort((a, b) => b.priority - a.priority);

  if (overridden.length > 0) {
    return {
      campaigns: [...overridden, ...scheduledActive],
      isOverrideMode: true,
      isFallback: false,
    };
  }

  if (scheduledActive.length > 0) {
    return {
      campaigns: scheduledActive,
      isOverrideMode: false,
      isFallback: false,
    };
  }

  return {
    campaigns: [DEFAULT_PROMO_BANNER],
    isOverrideMode: false,
    isFallback: true,
  };
}

/**
 * Merges persisted admin edits with the built-in multi-year calendar so new default festivals
 * are always present on refresh or version updates without losing custom admin campaigns.
 */
export function mergeCampaignsWithDefaults(
  saved: FestivalCampaign[] | null,
  refDateStr: string
): FestivalCampaign[] {
  const defaults = buildDefaultFestivalCampaigns(refDateStr);
  if (!saved || !Array.isArray(saved) || saved.length === 0) return defaults;

  const byId = new Map<string, FestivalCampaign>();
  defaults.forEach((d) => byId.set(d.id, d));

  saved.forEach((item) => {
    if (byId.has(item.id)) {
      const def = byId.get(item.id)!;
      byId.set(item.id, {
        ...def,
        ...item,
        schedules: item.schedules?.length ? item.schedules : def.schedules,
      });
    } else if (item.isCustom) {
      byId.set(item.id, item);
    }
  });

  return Array.from(byId.values());
}
