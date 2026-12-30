import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowLeftRight,
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Heart,
  Home,
  Moon,
  Scan,
  Search,
  Sparkles,
  Star,
  Sun,
  Timer,
  User,
} from 'lucide-react';
import { Locale, RecipeCardDto } from '@recipe-finder/contracts';
import { api } from '../lib/api.js';
import { NutriLogo } from '../components/NutriLogo.js';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export interface LoginIntent {
  tab?: 'home' | 'search';
  searchQuery?: string;
}

interface LandingPageProps {
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  isDark: boolean;
  onToggleDarkMode: () => void;
  onOpenLogin: (intent?: LoginIntent) => void;
  featuredRecipes?: RecipeCardDto[];
}

interface DishCardItem {
  id: 'salad' | 'plov' | 'manti';
  img: string;
  rating: string;
  ai: number;
  type: 'full' | 'partial';
  time: number;
  title: Record<Locale, string>;
  desc: Record<Locale, string>;
  swap: Record<Locale, string> | null;
}

type StapleId = 'beef' | 'carrot' | 'rice' | 'tomato' | 'garlic' | 'pumpkin';

const TelegramPlaneIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="currentColor"
      d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.161-1.97 9.281c-.145.658-.537.818-1.084.508l-3-2.211-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.833.94z"
    />
  </svg>
);

const COPY = {
  [Locale.UZ]: {
    navHome: 'Bosh sahifa',
    navRecipes: 'Top retseptlar',
    navVision: 'Vision AI',
    navFeatures: 'Imkoniyatlar',
    navLogin: 'Kirish',
    offlineTag: 'Offline',
    heroBadge: '100% Offline AI • YOLO11m + LightGBM',
    heroTitle: 'Muzlatgichda Bor Mahsulotdan Nima Pishiramiz?',
    heroSub:
      "1–5 ta rasm yuklang yoki uydagi masalliqlarni tanlang. Offline AI 160+ o'zbek milliy va xalqaro retseptlardan eng mosini soniyalar ichida topib beradi.",
    heroCtaPrimary: 'Rasmdan aniqlash',
    heroCtaSecondary: "Retseptlarni ko'rish",
    quickLabel: "Tezkor masalliqlar (bosib ko'ring):",
    matchesSuffix: 'ta mos retsept',
    heroPillScore: '98% AI moslik',
    heroPillSub: "To'liq mos • 5/5 masalliq",
    heroPillVision: '1–5 rasm • 0.3s offline',
    topTitle: 'Top Retseptlar',
    topSub: 'LightGBM + TF-IDF reyting modeli tanlagan eng mos milliy va xalqaro taomlar',
    filterAll: 'Hammasi',
    filterFull: "To'liq mos",
    filterPartial: 'Almashtirish bilan',
    matchFull: "To'liq mos",
    matchPartial: '1 ta almashtirish',
    timeUnit: 'daq',
    prevAria: 'Oldingi',
    nextAria: 'Keyingi',
    openRecipeAria: 'Retseptni ochish uchun kirish',
    visionToggleLabel: 'YOLO11m + 2×2 Slicing ramkalari',
    visionTitle: '5 tagacha rasmdan jonli aniqlash va aqlli almashtirish',
    visionDescLead: 'Ikki bosqichli ',
    visionDescMid:
      " ansambli rasmni 2×2 bo'laklarga ajratib mayda masalliqlarni ham topadi. Yetishmayotgan mahsulot bo'lsa, ",
    visionDescEnd: ' shu kategoriyadan darhol almashtirish taklif qiladi ',
    visionSwapExample: "mol → qo'y go'shti",
    bboxTomato: 'pomidor • 98%',
    bboxCarrot: 'sabzi • 96%',
    bboxEgg: 'tuxum • 95%',
    bboxCucumber: 'bodring • 94%',
    metricRecipes: 'Retsept bazasi',
    visionCta: "Pishirish rejimini ko'rish",
    mobileTitle: 'Porsiya kalkulyatori va Pishirish rejimi — barcha qurilmalarda',
    mobileDesc:
      "Porsiya sonini o'zgartirsangiz, barcha grammlar va kasrlar avtomatik qayta hisoblanadi. Pishirish rejimida ekran o'chib qolmaydi (Screen Wake Lock), taymer va qadamlar saqlanib boradi.",
    badgeWebTitle: 'Responsive Web App',
    badgeWebSub: 'UZ • RU • EN / Dark',
    badgeBotTitle: 'Tezkor kirish',
    phoneAiMatch: '96% AI moslik',
    phoneDish: 'Toshkent Palovi',
    phoneMeta: '55 daq • 4.9',
    servingsLabel: 'Porsiya',
    miniSoup: "Qovoqli sho'rva",
    miniManti: 'Buxoro mantisi',
    miniMantiMeta: '45 daq • 4.8',
    servicesTitle: 'Asosiy Imkoniyatlar',
    servicesSub: 'Oziq-ovqat isrofgarchiligini kamaytiruvchi aqlli ekotizim',
    srv1T: 'Vision AI (1–5 rasm)',
    srv1D: 'YOLO11m + YOLOE-11L, jonli bounding box va 2×2 Slicing',
    srv2T: 'LightGBM Reyting',
    srv2D: '99.25% NDCG@5 aniqlik va masalliq almashtirish takliflari',
    srv3T: 'Pishirish Rejimi',
    srv3D: 'ServingScaler, Screen Wake Lock, taymer va autosave',
    srv4T: '100% Offline & 3 Til',
    srv4D: "UZ / RU / EN, tashqi API'siz va graceful fallback himoyasi",
    footerAbout:
      "100% offline AI/ML asosidagi ko'p tilli aqlli oshxona platformasi. O'zbek milliy va xalqaro taomlar.",
    footerSearchT: 'Yangi masalliq taklif qiling yoki taom qidiring',
    footerPlaceholder: 'Masalan: Palov, Manti, Qovoq...',
    footerBtn: 'Qidirish',
    footerEmptyMsg: 'Iltimos, taom yoki masalliq nomini kiriting.',
    footerCol1: 'Platforma',
    footerCol2: 'AI Tizim',
    footerCopy: '© 2026 Nutri AI — Smart Culinary AI',
    footerStack: '100% Offline • PostgreSQL + NestJS + FastAPI',
    staples: {
      beef: "Mol go'shti",
      carrot: 'Sabzi',
      rice: 'Guruch',
      tomato: 'Pomidor',
      garlic: 'Sarimsoq',
      pumpkin: 'Qovoq',
    },
  },
  [Locale.RU]: {
    navHome: 'Главная',
    navRecipes: 'Топ рецепты',
    navVision: 'Vision AI',
    navFeatures: 'Возможности',
    navLogin: 'Войти',
    offlineTag: 'Offline',
    heroBadge: '100% Offline AI • YOLO11m + LightGBM',
    heroTitle: 'Что Приготовить из Продуктов в Холодильнике?',
    heroSub:
      'Загрузите от 1 до 5 фото или выберите продукты вручную. Offline AI мгновенно подберёт лучшие блюда из 160+ узбекских и мировых рецептов.',
    heroCtaPrimary: 'Распознать по фото',
    heroCtaSecondary: 'Смотреть рецепты',
    quickLabel: 'Быстрые продукты (нажмите):',
    matchesSuffix: 'рецептов найдено',
    heroPillScore: '98% AI совпадение',
    heroPillSub: 'Полное совпадение • 5/5',
    heroPillVision: '1–5 фото • 0.3с offline',
    topTitle: 'Топ Рецепты',
    topSub: 'Лучшие совпадения по рейтингу LightGBM + TF-IDF среди национальных и мировых блюд',
    filterAll: 'Все',
    filterFull: 'Полное совпадение',
    filterPartial: 'С заменой',
    matchFull: 'Полное',
    matchPartial: '1 замена',
    timeUnit: 'мин',
    prevAria: 'Предыдущий',
    nextAria: 'Следующий',
    openRecipeAria: 'Войти, чтобы открыть рецепт',
    visionToggleLabel: 'Рамки YOLO11m + 2×2 Slicing',
    visionTitle: 'Распознавание до 5 фото и умная замена продуктов',
    visionDescLead: 'Двухэтапный ансамбль ',
    visionDescMid:
      ' делит кадр на 2×2 фрагмента и находит даже мелкие ингредиенты. Если чего-то нет, ',
    visionDescEnd: ' мгновенно предложит замену из той же категории ',
    visionSwapExample: 'говядина → баранина',
    bboxTomato: 'помидор • 98%',
    bboxCarrot: 'морковь • 96%',
    bboxEgg: 'яйцо • 95%',
    bboxCucumber: 'огурец • 94%',
    metricRecipes: 'База рецептов',
    visionCta: 'Смотреть режим готовки',
    mobileTitle: 'Калькулятор порций и Режим готовки на любом устройстве',
    mobileDesc:
      'Меняйте число порций — все граммы и дроби пересчитаются автоматически. В режиме готовки экран не гаснет (Screen Wake Lock), а таймер и шаги сохраняются.',
    badgeWebTitle: 'Responsive Web App',
    badgeWebSub: 'UZ • RU • EN / Dark',
    badgeBotTitle: 'Быстрый вход',
    phoneAiMatch: '96% AI совпадение',
    phoneDish: 'Ташкентский Плов',
    phoneMeta: '55 мин • 4.9',
    servingsLabel: 'Порции',
    miniSoup: 'Тыквенный суп',
    miniManti: 'Бухарские манты',
    miniMantiMeta: '45 мин • 4.8',
    servicesTitle: 'Ключевые Возможности',
    servicesSub: 'Умная кухня для снижения пищевых отходов',
    srv1T: 'Vision AI (1–5 фото)',
    srv1D: 'YOLO11m + YOLOE-11L, живые рамки и 2×2 Slicing',
    srv2T: 'Рейтинг LightGBM',
    srv2D: '99.25% NDCG@5 и умные замены по категориям',
    srv3T: 'Режим готовки',
    srv3D: 'ServingScaler, Screen Wake Lock, таймер и автосохранение',
    srv4T: '100% Offline & 3 Языка',
    srv4D: 'UZ / RU / EN, без внешних API и с graceful fallback',
    footerAbout:
      'Мультиязычная умная кухня со 100% offline AI/ML. Узбекская национальная и мировая кухня.',
    footerSearchT: 'Предложите продукт или найдите блюдо',
    footerPlaceholder: 'Например: Плов, Манты, Тыква...',
    footerBtn: 'Найти',
    footerEmptyMsg: 'Пожалуйста, введите название блюда или продукта.',
    footerCol1: 'Платформа',
    footerCol2: 'AI Система',
    footerCopy: '© 2026 Nutri AI — Smart Culinary AI',
    footerStack: '100% Offline • PostgreSQL + NestJS + FastAPI',
    staples: {
      beef: 'Говядина',
      carrot: 'Морковь',
      rice: 'Рис',
      tomato: 'Помидор',
      garlic: 'Чеснок',
      pumpkin: 'Тыква',
    },
  },
  [Locale.EN]: {
    navHome: 'Home',
    navRecipes: 'Top Recipes',
    navVision: 'Vision AI',
    navFeatures: 'Features',
    navLogin: 'Sign In',
    offlineTag: 'Offline',
    heroBadge: '100% Offline AI • YOLO11m + LightGBM',
    heroTitle: "What Can You Cook With What's In Your Fridge?",
    heroSub:
      'Upload 1–5 photos or tap your ingredients. Offline AI instantly ranks 160+ authentic Uzbek and international dishes with smart substitutions.',
    heroCtaPrimary: 'Scan with AI',
    heroCtaSecondary: 'Explore Recipes',
    quickLabel: 'Quick staples (click to toggle):',
    matchesSuffix: 'matching recipes',
    heroPillScore: '98% AI match',
    heroPillSub: 'Full Match • 5/5 ingredients',
    heroPillVision: '1–5 photos • 0.3s offline',
    topTitle: 'Top Matches',
    topSub: 'Highest-ranked Uzbek and international recipes powered by LightGBM + TF-IDF',
    filterAll: 'All',
    filterFull: 'Full Match',
    filterPartial: 'With Substitution',
    matchFull: 'Full match',
    matchPartial: '1 swap',
    timeUnit: 'min',
    prevAria: 'Previous',
    nextAria: 'Next',
    openRecipeAria: 'Sign in to open recipe',
    visionToggleLabel: 'YOLO11m + 2×2 Slicing boxes',
    visionTitle: 'Live 5-photo detection & category substitutions',
    visionDescLead: 'Our two-stage ',
    visionDescMid:
      ' ensemble applies 2×2 zoom slicing to spot small ingredients offline. Missing something? ',
    visionDescEnd: ' immediately suggests same-category swaps ',
    visionSwapExample: 'beef → lamb',
    bboxTomato: 'tomato • 98%',
    bboxCarrot: 'carrot • 96%',
    bboxEgg: 'egg • 95%',
    bboxCucumber: 'cucumber • 94%',
    metricRecipes: 'Curated recipes',
    visionCta: 'Preview Cooking Mode',
    mobileTitle: 'Serving Scaler & Hands-Free Cooking Mode Anywhere',
    mobileDesc:
      'Adjust servings and every gram or fraction recalculates automatically. Full-screen Cooking Mode keeps your display awake (Wake Lock) with built-in timers.',
    badgeWebTitle: 'Responsive Web App',
    badgeWebSub: 'UZ • RU • EN / Dark',
    badgeBotTitle: 'Instant Sign-In',
    phoneAiMatch: '96% AI match',
    phoneDish: 'Tashkent Plov',
    phoneMeta: '55 min • 4.9',
    servingsLabel: 'Servings',
    miniSoup: 'Pumpkin Soup',
    miniManti: 'Bukhara Manti',
    miniMantiMeta: '45 min • 4.8',
    servicesTitle: 'Core Capabilities',
    servicesSub: 'Smart culinary AI built to eliminate food waste',
    srv1T: 'Vision AI (1–5 photos)',
    srv1D: 'YOLO11m + YOLOE-11L, live bounding boxes & 2×2 Slicing',
    srv2T: 'LightGBM Ranker',
    srv2D: '99.25% NDCG@5 accuracy with ingredient substitution',
    srv3T: 'Cooking Mode',
    srv3D: 'ServingScaler, Screen Wake Lock, timers & autosave',
    srv4T: '100% Offline & 3 Langs',
    srv4D: 'UZ / RU / EN, zero external APIs & graceful fallback',
    footerAbout:
      '100% offline AI/ML multilingual culinary platform for Uzbek and international cuisine.',
    footerSearchT: 'Search a dish or suggest a new ingredient',
    footerPlaceholder: 'e.g. Plov, Manti, Pumpkin...',
    footerBtn: 'Search',
    footerEmptyMsg: 'Please enter a dish or ingredient name.',
    footerCol1: 'Platform',
    footerCol2: 'AI Engine',
    footerCopy: '© 2026 Nutri AI — Smart Culinary AI',
    footerStack: '100% Offline • PostgreSQL + NestJS + FastAPI',
    staples: {
      beef: 'Beef',
      carrot: 'Carrot',
      rice: 'Rice',
      tomato: 'Tomato',
      garlic: 'Garlic',
      pumpkin: 'Pumpkin',
    },
  },
} as const;

const DISHES: DishCardItem[] = [
  {
    id: 'salad',
    img: '/landing/salad.jpg',
    rating: '4.9',
    ai: 98,
    type: 'full',
    time: 20,
    title: {
      [Locale.UZ]: 'Tovuqli Avokado Salati',
      [Locale.RU]: 'Салат с Курицей и Авокадо',
      [Locale.EN]: 'Grilled Chicken Avocado Salad',
    },
    desc: {
      [Locale.UZ]:
        "Qovurilgan tovuq filesi, yangi avokado, cherry pomidor va yong'oq bilan yengil taom.",
      [Locale.RU]: 'Куриное филе гриль, спелый авокадо, томаты черри и грецкий орех.',
      [Locale.EN]: 'Seared herb chicken, ripe avocado, cherry tomatoes & toasted walnuts.',
    },
    swap: null,
  },
  {
    id: 'plov',
    img: '/landing/plov.jpg',
    rating: '4.9',
    ai: 96,
    type: 'full',
    time: 55,
    title: {
      [Locale.UZ]: 'Toshkent Palovi',
      [Locale.RU]: 'Ташкентский Плов',
      [Locale.EN]: 'Tashkent Plov',
    },
    desc: {
      [Locale.UZ]:
        "Sariq va qizil sabzi, mol go'shti, no'xat hamda qovurilgan sarimsoq bilan klassik osh.",
      [Locale.RU]:
        'Классический плов с говядиной, жёлтой морковью, нутом и томлёным чесноком.',
      [Locale.EN]:
        'Authentic Uzbek plov with seared beef, sweet carrots, chickpeas & roasted garlic.',
    },
    swap: null,
  },
  {
    id: 'manti',
    img: '/landing/manti.jpg',
    rating: '4.8',
    ai: 91,
    type: 'partial',
    time: 45,
    title: {
      [Locale.UZ]: 'Buxoro Mantisi',
      [Locale.RU]: 'Бухарские Манты',
      [Locale.EN]: 'Bukhara Steamed Manti',
    },
    desc: {
      [Locale.UZ]:
        "Yupqa xamir, mayda to'g'ralgan go'sht, suzma va shivit bilan bug'da pishirilgan.",
      [Locale.RU]: 'Тонкое тесто, рубленое мясо на пару с йогуртовым соусом и свежим укропом.',
      [Locale.EN]: 'Hand-folded steamed dumplings with yogurt swirl, herb butter & fresh dill.',
    },
    swap: {
      [Locale.UZ]: "Almashtirish: mol → qo'y",
      [Locale.RU]: 'Замена: говядина → баранина',
      [Locale.EN]: 'Swap: beef → lamb',
    },
  },
];

const STAPLE_LIST: Array<{ id: StapleId; emoji: string }> = [
  { id: 'beef', emoji: '🥩' },
  { id: 'carrot', emoji: '🥕' },
  { id: 'rice', emoji: '🍚' },
  { id: 'tomato', emoji: '🍅' },
  { id: 'garlic', emoji: '🧄' },
  { id: 'pumpkin', emoji: '🎃' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  locale,
  onChangeLocale,
  isDark,
  onToggleDarkMode,
  onOpenLogin,
}) => {
  const t = COPY[locale] || COPY[Locale.UZ];
  const rootRef = useRef<HTMLDivElement>(null);
  const matchBadgeRef = useRef<HTMLSpanElement>(null);
  const servingsCountRef = useRef<HTMLSpanElement>(null);
  const cardsGridRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const slideTlRef = useRef<gsap.core.Timeline | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const navLinksRef = useRef<HTMLDivElement>(null);
  const navIndicatorRef = useRef<HTMLSpanElement>(null);
  const navIndicatorInitRef = useRef<boolean>(false);

  const [activeNav, setActiveNav] = useState<'hero' | 'top-list' | 'vision-ai' | 'services'>('hero');
  const [selectedStaples, setSelectedStaples] = useState<StapleId[]>(['beef', 'carrot', 'rice']);
  const [filter, setFilter] = useState<'all' | 'full' | 'partial'>('all');
  const [carouselOffset, setCarouselOffset] = useState<number>(1);
  const [visionActive, setVisionActive] = useState<boolean>(true);
  const [servings, setServings] = useState<number>(4);
  const [botUsername, setBotUsername] = useState<string>('Nutri_AI_auth_bot');
  const [footerQuery, setFooterQuery] = useState<string>('');
  const [footerError, setFooterError] = useState<string | null>(null);

  // Fetch live configured Telegram bot username (fallback gracefully if API offline)
  useEffect(() => {
    let active = true;
    api
      .getTelegramBotStatus()
      .then((res) => {
        if (active && res.configured && res.botUsername) {
          setBotUsername(res.botUsername);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filteredDishes = useMemo(() => {
    return DISHES.filter((dish) => filter === 'all' || dish.type === filter);
  }, [filter]);

  // 5-slot seamless circular track centered on `carouselOffset`:
  // Desktop shows slots [1, 2, 3] (slot 2 elevated in center); Mobile shows slot [2].
  // Slots 0 and 4 sit ready just off the left/right edges for silky horizontal gliding.
  const trackSlots = useMemo(() => {
    const n = filteredDishes.length;
    if (n === 0) return [];
    const safeCenter = ((carouselOffset % n) + n) % n;
    return [-2, -1, 0, 1, 2].map((delta, slotIdx) => {
      const dishIdx = ((safeCenter + delta) % n + n) % n;
      return {
        slotIdx,
        dishIdx,
        dish: filteredDishes[dishIdx],
      };
    });
  }, [filteredDishes, carouselOffset]);

  const useSlidingTrack = filteredDishes.length >= 2;

  const matchCount = useMemo(() => {
    const count = selectedStaples.length;
    return count === 0 ? 160 : Math.max(4, count * 5 - 1);
  }, [selectedStaples.length]);

  const scrollToSection = (id: 'hero' | 'top-list' | 'vision-ai' | 'mobile-app' | 'services') => {
    if (id !== 'mobile-app') {
      setActiveNav(id);
    }
    if (id === 'hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // GSAP orchestrated entrance, scroll reveals, subtle ambient parallax, and reduced-motion guard
  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: '(min-width: 1024px)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { isDesktop, reduceMotion } = context.conditions as {
            isDesktop: boolean;
            reduceMotion: boolean;
          };

          // Active navbar tracking regardless of reduced-motion
          (['hero', 'top-list', 'vision-ai', 'services'] as const).forEach((sectionId) => {
            ScrollTrigger.create({
              trigger: `#${sectionId}`,
              start: 'top 45%',
              end: 'bottom 45%',
              onEnter: () => setActiveNav(sectionId),
              onEnterBack: () => setActiveNav(sectionId),
            });
          });

          if (reduceMotion) {
            return;
          }

          // 1. Hero Entrance Timeline (Apple crisp exponential ease-out)
          const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
          heroTl
            .from('.gsap-nav', {
              y: -18,
              autoAlpha: 0,
              duration: 0.6,
              clearProps: 'transform,opacity,visibility',
            })
            .from(
              '.gsap-hero-item',
              {
                y: 26,
                autoAlpha: 0,
                duration: 0.72,
                stagger: 0.08,
                clearProps: 'transform,opacity,visibility',
              },
              '-=0.36',
            )
            .from(
              '.gsap-hero-plate',
              {
                scale: 0.9,
                rotation: -7,
                autoAlpha: 0,
                duration: 0.95,
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
              },
              '-=0.68',
            )
            .from(
              '.gsap-hero-lens',
              {
                y: 18,
                scale: 0.9,
                autoAlpha: 0,
                duration: 0.62,
                stagger: 0.12,
                ease: 'back.out(1.4)',
                clearProps: 'transform,opacity,visibility',
              },
              '-=0.52',
            );

          // Gentle continuous ambient float on Hero plate & Lenses (GPU transform only)
          gsap.to('.gsap-float-primary', {
            y: -9,
            duration: 3.4,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });
          gsap.to('.gsap-float-secondary', {
            y: -7,
            duration: 3.9,
            delay: 0.9,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut',
          });

          // Subtle scrubbed parallax on ambient blobs & plates on desktop
          if (isDesktop) {
            gsap.to('.blob-sage-tl', {
              y: 110,
              x: 40,
              ease: 'none',
              scrollTrigger: {
                trigger: rootRef.current,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 1.4,
              },
            });
            gsap.to('.blob-amber-mid', {
              y: -120,
              ease: 'none',
              scrollTrigger: {
                trigger: rootRef.current,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 1.6,
              },
            });
            gsap.to('.blob-silver-mid', {
              y: 100,
              ease: 'none',
              scrollTrigger: {
                trigger: rootRef.current,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 1.5,
              },
            });
          }

          // 2. Top List Section ScrollTrigger Reveal (top-to-bottom order)
          gsap.from('.gsap-top-header', {
            y: 22,
            autoAlpha: 0,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: '#top-list',
              start: 'top 92%',
              once: true,
            },
          });

          gsap.from('.gsap-carousel-stage', {
            y: 28,
            autoAlpha: 0,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: '#top-list',
              start: 'top 88%',
              once: true,
            },
          });

          // 3. Vision AI Split Showcase
          const visionTl = gsap.timeline({
            scrollTrigger: {
              trigger: '#vision-ai',
              start: 'top 90%',
              once: true,
            },
          });
          visionTl
            .from('.gsap-vision-bowl', {
              scale: 0.92,
              rotation: 5,
              autoAlpha: 0,
              duration: 0.78,
              ease: 'power3.out',
              clearProps: 'transform,opacity,visibility',
            })
            .from(
              '.gsap-vision-copy',
              {
                y: 22,
                autoAlpha: 0,
                duration: 0.62,
                stagger: 0.07,
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
              },
              '-=0.55',
            );

          // 4. Mobile & Cooking Mode Showcase
          const mobileTl = gsap.timeline({
            scrollTrigger: {
              trigger: '#mobile-app',
              start: 'top 92%',
              once: true,
            },
          });
          mobileTl
            .from('.gsap-mobile-copy', {
              y: 22,
              autoAlpha: 0,
              duration: 0.62,
              stagger: 0.07,
              ease: 'power3.out',
              clearProps: 'transform,opacity,visibility',
            })
            .from(
              '.gsap-phone-shell',
              {
                y: 28,
                scale: 0.96,
                autoAlpha: 0,
                duration: 0.72,
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
              },
              '-=0.48',
            )
            .from(
              '.gsap-mini-card',
              {
                scale: 0.86,
                y: 14,
                autoAlpha: 0,
                duration: 0.56,
                stagger: 0.1,
                ease: 'back.out(1.5)',
                clearProps: 'transform,opacity,visibility',
              },
              '-=0.42',
            );

          // 5. Services 4 Frosted Tiles
          gsap.from('.gsap-service-tile', {
            y: 24,
            scale: 0.97,
            autoAlpha: 0,
            duration: 0.58,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: '#services',
              start: 'top 92%',
              once: true,
            },
          });

          // 6. Grounded Frosted Footer
          gsap.from('.gsap-footer', {
            y: 24,
            autoAlpha: 0,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: 'footer',
              start: 'top 95%',
              once: true,
            },
          });
        },
      );

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  // Interruptible Apple-style micro-spring helpers (contextSafe)
  const pulseElement = contextSafe((el: HTMLElement | null, scaleFrom = 1.16) => {
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      el,
      { scale: scaleFrom },
      { scale: 1, duration: 0.34, ease: 'back.out(2.2)', overwrite: 'auto', clearProps: 'transform' },
    );
  });

  const getCarouselMetrics = () => {
    const track = trackRef.current;
    if (!track) return null;
    const slots = track.querySelectorAll<HTMLElement>('.gsap-track-slot');
    if (slots.length < 5) return null;
    const step = slots[1].offsetLeft - slots[0].offsetLeft;
    if (step <= 0) return null;
    const isDesktop = window.innerWidth >= 768;
    const restX = isDesktop ? -step : -2 * step;
    return { track, slots, step, isDesktop, restX };
  };

  // Keep sliding track seated accurately at restX after offset/filter changes & window resizes
  useLayoutEffect(() => {
    const metrics = getCarouselMetrics();
    if (!metrics) return;
    const { track, slots, isDesktop, restX } = metrics;

    gsap.set(track, { x: restX });
    slots.forEach((slot, idx) => {
      const card = slot.querySelector<HTMLElement>('.gsap-dish-card');
      const isCenter = isDesktop && idx === 2;
      const isOffscreen = isDesktop ? idx === 0 || idx === 4 : idx !== 2;
      if (card) {
        gsap.set(card, {
          y: isCenter ? -16 : 0,
          scale: isCenter ? 1.03 : 1,
          opacity: isOffscreen ? 0.35 : 1,
          zIndex: isCenter ? 10 : 1,
        });
      }
    });
  }, [carouselOffset, filter, filteredDishes.length]);

  useEffect(() => {
    const onResize = () => {
      if (slideTlRef.current?.isActive()) return;
      const metrics = getCarouselMetrics();
      if (!metrics) return;
      const { track, slots, isDesktop, restX } = metrics;
      gsap.set(track, { x: restX });
      slots.forEach((slot, idx) => {
        const card = slot.querySelector<HTMLElement>('.gsap-dish-card');
        const isCenter = isDesktop && idx === 2;
        const isOffscreen = isDesktop ? idx === 0 || idx === 4 : idx !== 2;
        if (card) {
          gsap.set(card, {
            y: isCenter ? -16 : 0,
            scale: isCenter ? 1.03 : 1,
            opacity: isOffscreen ? 0.35 : 1,
            zIndex: isCenter ? 10 : 1,
          });
        }
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Apple sliding GSAP indicator pill for Landing Navbar links
  useLayoutEffect(() => {
    const container = navLinksRef.current;
    const indicator = navIndicatorRef.current;
    if (!container || !indicator) return;

    const activeEl = container.querySelector<HTMLElement>(`[data-nav-id="${activeNav}"]`);
    if (!activeEl) return;

    const targetX = activeEl.offsetLeft;
    const targetWidth = activeEl.offsetWidth;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!navIndicatorInitRef.current || reduceMotion) {
      navIndicatorInitRef.current = true;
      gsap.set(indicator, { x: targetX, width: targetWidth, opacity: 1 });
    } else {
      gsap.to(indicator, {
        x: targetX,
        width: targetWidth,
        opacity: 1,
        duration: 0.42,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    }
  }, [activeNav, locale]);

  const handleToggleStaple = (id: StapleId) => {
    setSelectedStaples((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    pulseElement(matchBadgeRef.current, 1.1);
  };

  // True slow, silky horizontal conveyor glide (`0.9s`, `power2.inOut`)
  const handleShiftCarousel = (direction: -1 | 1) => {
    const n = filteredDishes.length;
    if (n <= 1) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCarouselOffset((prev) => ((prev + direction) % n + n) % n);
      return;
    }

    // If a slide is already in flight, settle it cleanly before starting the next step
    if (slideTlRef.current?.isActive()) {
      slideTlRef.current.progress(1);
      return;
    }

    const metrics = getCarouselMetrics();
    if (!metrics) {
      setCarouselOffset((prev) => ((prev + direction) % n + n) % n);
      return;
    }

    const { track, slots, step, isDesktop, restX } = metrics;
    const targetX = restX - direction * step;
    const nextCenterSlotIdx = 2 + direction; // 3 when going right (+1), 1 when going left (-1)
    const outgoingEdgeIdx = isDesktop ? (direction === 1 ? 1 : 3) : 2;
    const incomingEdgeIdx = isDesktop ? (direction === 1 ? 4 : 0) : nextCenterSlotIdx;

    const tl = gsap.timeline({
      defaults: { duration: 0.9, ease: 'power2.inOut' },
      onComplete: () => {
        slideTlRef.current = null;
        setCarouselOffset((prev) => ((prev + direction) % n + n) % n);
      },
    });
    slideTlRef.current = tl;

    // 1. Glide the entire track smoothly horizontally
    tl.to(track, { x: targetX }, 0);

    // 2. Choreograph elevation, scale, and edge fade across every slot in sync
    slots.forEach((slot, idx) => {
      const card = slot.querySelector<HTMLElement>('.gsap-dish-card');
      if (!card) return;

      const becomesCenter = isDesktop && idx === nextCenterSlotIdx;
      const leavesCenter = isDesktop && idx === 2;
      const isOutgoing = idx === outgoingEdgeIdx;
      const isIncoming = idx === incomingEdgeIdx;

      if (becomesCenter) {
        tl.to(card, { y: -16, scale: 1.03, opacity: 1, zIndex: 10 }, 0);
      } else if (leavesCenter) {
        tl.to(card, { y: 0, scale: 1, opacity: 1, zIndex: 1 }, 0);
      } else if (isOutgoing) {
        tl.to(card, { opacity: 0.25, scale: 0.97 }, 0);
      } else if (isIncoming) {
        tl.to(card, { opacity: 1, scale: 1 }, 0);
      }
    });
  };

  const handleSelectFilter = (nextFilter: 'all' | 'full' | 'partial') => {
    if (nextFilter === filter) return;
    if (slideTlRef.current?.isActive()) {
      slideTlRef.current.kill();
      slideTlRef.current = null;
    }
    setFilter(nextFilter);
    setCarouselOffset(nextFilter === 'all' ? 1 : 0);
  };

  const handleJumpToDishOffset = (targetIdx: number) => {
    const n = filteredDishes.length;
    if (n <= 1) return;
    const current = ((carouselOffset % n) + n) % n;
    if (targetIdx === current) return;
    const forwardDist = (targetIdx - current + n) % n;
    const direction: -1 | 1 = forwardDist <= n / 2 ? 1 : -1;
    handleShiftCarousel(direction);
  };

  const handleChangeServings = (delta: number) => {
    setServings((prev) => {
      const next = Math.max(1, Math.min(12, prev + delta));
      if (next !== prev) {
        requestAnimationFrame(() => pulseElement(servingsCountRef.current, 1.24));
      }
      return next;
    });
  };

  const specularRafRef = useRef<number | null>(null);
  const handleSpecularMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (specularRafRef.current !== null) return;
    specularRafRef.current = requestAnimationFrame(() => {
      specularRafRef.current = null;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${clientX - rect.left}px`);
      el.style.setProperty('--my', `${clientY - rect.top}px`);
    });
  };

  const handleFooterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = footerQuery.trim();
    if (!cleaned) {
      setFooterError(t.footerEmptyMsg);
      return;
    }
    setFooterError(null);
    onOpenLogin({ tab: 'home', searchQuery: cleaned });
  };

  return (
    <div
      ref={rootRef}
      className="nutri-liquid-landing relative min-h-screen antialiased selection:bg-[#0C9560]/20 dark:selection:bg-[#75E3A2]/25"
    >
      {/* AMBIENT ORGANIC MESH GRADIENT BACKDROP */}
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-blob blob-sage-tl" />
        <div className="ambient-blob blob-mint-tr" />
        <div className="ambient-blob blob-amber-mid" />
        <div className="ambient-blob blob-silver-mid" />
        <div className="ambient-blob blob-peach-bl" />
        <div className="ambient-blob blob-sage-br" />
      </div>

      {/* MAIN PAGE CONTENT */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* ============================================================
             0. FLOATING LIQUID GLASS NAVBAR
             ============================================================ */}
        <header className="gsap-nav sticky top-3 z-40 px-4 sm:px-6 lg:px-8 pt-2">
          <nav
            aria-label="Primary"
            className="max-w-6xl mx-auto liquid-glass-strong rounded-full px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2 sm:gap-3"
          >
            {/* Brand */}
            <a
              href="#hero"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('hero');
              }}
              className="flex items-center shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary rounded-full pr-1"
            >
              <NutriLogo className="h-7 sm:h-8" alt="Nutri AI" />
            </a>

            {/* Center Anchor Links with Apple Sliding GSAP Pill Indicator */}
            <div
              ref={navLinksRef}
              className="hidden md:flex items-center gap-1 text-[13px] font-medium relative p-1 rounded-full"
            >
              <span
                ref={navIndicatorRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full opacity-0 bg-emerald-600/15 dark:bg-emerald-400/20 border border-emerald-600/25 dark:border-emerald-300/30 shadow-[0_4px_14px_-4px_rgba(12,149,96,0.28)]"
              />
              {(
                [
                  { id: 'hero', label: t.navHome },
                  { id: 'top-list', label: t.navRecipes },
                  { id: 'vision-ai', label: t.navVision },
                  { id: 'services', label: t.navFeatures },
                ] as const
              ).map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <a
                    key={item.id}
                    data-nav-id={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(item.id);
                    }}
                    aria-current={isActive ? 'location' : undefined}
                    className={`relative z-10 px-3.5 py-1.5 rounded-full transition-all duration-200 active:scale-95 ${
                      isActive
                        ? 'font-bold text-[#064B38] dark:text-[#86F2B4]'
                        : 'hover:bg-emerald-950/5 dark:hover:bg-emerald-300/10 hover:text-[#064B38] dark:hover:text-[#A7F3C4]'
                    }`}
                    style={isActive ? undefined : { color: 'var(--lg-ink-secondary)' }}
                  >
                    {item.label}
                  </a>
                );
              })}
            </div>

            {/* Right Controls: Locale Switcher + Theme Toggle + Login Pill */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div
                className="flex items-center p-0.5 rounded-full liquid-glass-subtle text-[11px] font-semibold"
                role="group"
                aria-label="Language"
              >
                {([Locale.UZ, Locale.RU, Locale.EN] as const).map((loc) => {
                  const active = locale === loc;
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => onChangeLocale(loc)}
                      aria-pressed={active}
                      className={`px-2 sm:px-2.5 py-1 rounded-full transition-all duration-200 active:scale-95 ${
                        active ? 'pill-nutri-active' : ''
                      }`}
                      style={active ? undefined : { color: 'var(--lg-ink-secondary)' }}
                    >
                      {loc.toUpperCase()}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onToggleDarkMode}
                className="w-8 h-8 rounded-full btn-liquid-frosted flex items-center justify-center shrink-0"
                title={isDark ? 'Light mode' : 'Dark mode'}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => onOpenLogin()}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-full btn-liquid-nutri text-xs font-semibold shrink-0"
              >
                <span>{t.navLogin}</span>
              </button>
            </div>
          </nav>
        </header>

        {/* ============================================================
             1. HERO SECTION (ASYMMETRIC EDITORIAL + FLOATING PLOV PLATE)
             ============================================================ */}
        <section id="hero" className="relative scroll-mt-28 pt-14 sm:pt-20 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-6 space-y-6">
              {/* Display Headline */}
              <h1 className="gsap-hero-item text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-[-0.035em] leading-[1.07]">
                {t.heroTitle}
              </h1>

              {/* Subtitle */}
              <p
                className="gsap-hero-item text-[15px] sm:text-base leading-relaxed max-w-lg"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {t.heroSub}
              </p>

              {/* Dual Liquid Glass Pill CTAs */}
              <div className="gsap-hero-item flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenLogin({ tab: 'search' })}
                  className="btn-liquid-nutri rounded-full px-6 py-3 text-sm font-semibold inline-flex items-center gap-2"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t.heroCtaPrimary}</span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('top-list')}
                  className="btn-liquid-frosted rounded-full px-6 py-3 text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>{t.heroCtaSecondary}</span>
                  <ArrowRight className="w-4 h-4 opacity-75" />
                </button>
              </div>

              {/* Interactive Quick-Select Staples Bar */}
              <div className="gsap-hero-item pt-3">
                <div className="liquid-glass rounded-[24px] p-4 space-y-3 max-w-lg">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold" style={{ color: 'var(--lg-ink-secondary)' }}>
                      {t.quickLabel}
                    </span>
                    <span
                      ref={matchBadgeRef}
                      className="tabular-nums font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1"
                      style={{
                        background: 'var(--accent-nutri-soft)',
                        color: 'var(--accent-nutri)',
                      }}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>
                        {matchCount} {t.matchesSuffix}
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {STAPLE_LIST.map((staple) => {
                      const active = selectedStaples.includes(staple.id);
                      return (
                        <button
                          key={staple.id}
                          type="button"
                          onClick={() => handleToggleStaple(staple.id)}
                          aria-pressed={active}
                          className={`staple-chip px-3 py-1.5 rounded-full liquid-glass-subtle text-xs font-medium inline-flex items-center gap-1.5 ${
                            active ? 'active' : ''
                          }`}
                          style={active ? undefined : { color: 'var(--lg-ink-primary)' }}
                        >
                          <span aria-hidden="true">{staple.emoji}</span>
                          <span>{t.staples[staple.id]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Visual Column: Floating Studio Uzbek Plov Plate + Liquid Glass AI Lenses */}
            <div className="lg:col-span-6 relative flex items-center justify-center py-4 sm:py-6">
              <div
                aria-hidden="true"
                className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-white/35 dark:bg-emerald-500/10 blur-3xl pointer-events-none"
              />

              <div className="relative w-[290px] h-[290px] sm:w-[410px] sm:h-[410px] lg:w-[440px] lg:h-[440px]">
                {/* Floating Studio Uzbek Plov Plate */}
                <div className="gsap-hero-plate gsap-float-primary dish-plate-wrap w-full h-full">
                  <img
                    src="/landing/plov.jpg"
                    alt="Toshkent Palovi — Nutri AI"
                    width={440}
                    height={440}
                    loading="eager"
                  />
                </div>

                {/* Floating Liquid Glass AI Match Lens (Top Right) */}
                <div className="gsap-hero-lens gsap-float-secondary liquid-glass-strong rounded-2xl px-3.5 py-2.5 absolute -top-2 -right-2 sm:top-4 sm:-right-4 flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--accent-nutri-soft)',
                      color: 'var(--accent-nutri)',
                    }}
                  >
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="leading-tight">
                    <div
                      className="text-xs font-bold tabular-nums"
                      style={{ color: 'var(--lg-ink-primary)' }}
                    >
                      {t.heroPillScore}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                      {t.heroPillSub}
                    </div>
                  </div>
                </div>

                {/* Floating Liquid Glass Vision Lens (Bottom Left) */}
                <div className="gsap-hero-lens liquid-glass-strong rounded-2xl px-3.5 py-2.5 absolute -bottom-2 -left-2 sm:bottom-5 sm:-left-6 flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: 'var(--accent-leaf-soft)',
                      color: 'var(--accent-nutri-leaf)',
                    }}
                  >
                    <Scan className="w-4 h-4" />
                  </div>
                  <div className="leading-tight">
                    <div className="text-xs font-bold" style={{ color: 'var(--lg-ink-primary)' }}>
                      YOLO11m Vision
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                      {t.heroPillVision}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
             2. TOP LIST — OVERLAPPING PLATE LIQUID GLASS CAROUSEL
             ============================================================ */}
        <section id="top-list" className="scroll-mt-20 py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            {/* Section Header */}
            <div className="gsap-top-header text-center max-w-xl mx-auto mb-10 sm:mb-14 space-y-2.5">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em]">{t.topTitle}</h2>
              <p
                className="text-sm sm:text-[15px]"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {t.topSub}
              </p>

              {/* Filter Pills */}
              <div
                className="inline-flex items-center gap-1 p-1 rounded-full liquid-glass mt-3 text-xs font-semibold"
                role="group"
                aria-label="Filter recipes"
              >
                {(
                  [
                    { key: 'all', label: t.filterAll },
                    { key: 'full', label: t.filterFull },
                    { key: 'partial', label: t.filterPartial },
                  ] as const
                ).map((item) => {
                  const active = filter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSelectFilter(item.key)}
                      aria-pressed={active}
                      className={`px-3.5 py-1.5 rounded-full transition-all duration-200 active:scale-95 ${
                        active ? 'pill-nutri-active' : ''
                      }`}
                      style={active ? undefined : { color: 'var(--lg-ink-secondary)' }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3-Card Horizontal Sliding Glass Carousel Row */}
            <div
              className="gsap-carousel-stage relative flex items-center gap-3 sm:gap-5"
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (touchStartXRef.current === null || !useSlidingTrack) return;
                const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
                const delta = endX - touchStartXRef.current;
                touchStartXRef.current = null;
                if (Math.abs(delta) > 42) {
                  handleShiftCarousel(delta < 0 ? 1 : -1);
                }
              }}
            >
              {/* Left Arrow */}
              {useSlidingTrack && (
                <button
                  type="button"
                  onClick={() => handleShiftCarousel(-1)}
                  className="hidden md:flex w-11 h-11 rounded-full btn-liquid-nutri items-center justify-center shrink-0 group active:scale-90 z-20"
                  aria-label={t.prevAria}
                >
                  <ChevronLeft className="w-5 h-5 transition-transform duration-200 group-hover:-translate-x-0.5" />
                </button>
              )}

              {/* Sliding Track Viewport (Clips Strictly Horizontally with Full Plate & Shadow Breathing Room) */}
              {useSlidingTrack ? (
                <div
                  ref={cardsGridRef}
                  className="w-full overflow-x-clip overflow-y-visible pt-24 pb-10 -mt-10 -mb-6 px-2"
                >
                  <div
                    ref={trackRef}
                    className="flex items-stretch gap-6 will-change-transform"
                  >
                    {trackSlots.map(({ slotIdx, dish }) => {
                      const isCenter = slotIdx === 2;
                      return (
                        <div
                          key={slotIdx}
                          className="gsap-track-slot flex-none w-full md:w-[calc((100%-48px)/3)] flex"
                        >
                          <article
                            onPointerMove={handleSpecularMove}
                            className={`gsap-dish-card w-full liquid-glass specular-card rounded-[32px] px-6 pb-6 pt-20 sm:pt-24 flex flex-col justify-between relative ${
                              isCenter
                                ? 'ring-1 ring-emerald-500/25 dark:ring-emerald-300/25'
                                : ''
                            }`}
                          >
                            {/* Overlapping Circular Studio Plate (Uniform base size so scale transition has 0px pop!) */}
                            <div className="dish-plate-wrap w-32 h-32 sm:w-36 sm:h-36 -top-14 absolute left-1/2 -translate-x-1/2">
                              <img
                                src={dish.img}
                                alt={dish.title[locale]}
                                loading="lazy"
                                width={160}
                                height={160}
                              />
                            </div>

                            <div className="space-y-3 mt-4">
                              {/* Rating + AI Match Pill */}
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="inline-flex items-center gap-1 text-xs font-bold tabular-nums"
                                  style={{ color: '#d97706' }}
                                >
                                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                                  <span>{dish.rating}</span>
                                </span>
                                <span
                                  className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums inline-flex items-center gap-1"
                                  style={{
                                    background: 'var(--accent-nutri-soft)',
                                    color: 'var(--accent-nutri)',
                                  }}
                                >
                                  <Sparkles className="w-3 h-3" />
                                  <span>{dish.ai}% AI</span>
                                </span>
                              </div>

                              {/* Title & Description */}
                              <div>
                                <h3 className="text-base font-bold tracking-tight leading-snug">
                                  {dish.title[locale]}
                                </h3>
                                <p
                                  className="text-xs leading-relaxed mt-1.5"
                                  style={{ color: 'var(--lg-ink-secondary)' }}
                                >
                                  {dish.desc[locale]}
                                </p>
                              </div>

                              {/* Match Badge / Substitution */}
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                <span
                                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold liquid-glass-subtle inline-flex items-center gap-1"
                                  style={{
                                    color:
                                      dish.type === 'full'
                                        ? 'var(--accent-nutri)'
                                        : 'var(--accent-nutri-leaf)',
                                  }}
                                >
                                  {dish.type === 'full' ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      <span>{t.matchFull}</span>
                                    </>
                                  ) : (
                                    <>
                                      <ArrowLeftRight className="w-3 h-3" />
                                      <span>{t.matchPartial}</span>
                                    </>
                                  )}
                                </span>
                                {dish.swap && (
                                  <span
                                    className="px-2.5 py-1 rounded-full text-[11px] font-medium liquid-glass-subtle"
                                    style={{ color: 'var(--lg-ink-muted)' }}
                                  >
                                    {dish.swap[locale]}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Footer Row: Time + Action Circle */}
                            <div className="mt-6 pt-3.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between">
                              <span
                                className="text-sm font-bold tabular-nums inline-flex items-center gap-1.5"
                                style={{ color: 'var(--lg-ink-primary)' }}
                              >
                                <Clock className="w-3.5 h-3.5 opacity-70" />
                                <span>{dish.time}</span>
                                <span
                                  className="text-xs font-medium"
                                  style={{ color: 'var(--lg-ink-muted)' }}
                                >
                                  {t.timeUnit}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenLogin({ tab: 'home' })}
                                className="w-9 h-9 rounded-full btn-liquid-nutri flex items-center justify-center"
                                aria-label={t.openRecipeAria}
                              >
                                <ArrowRight className="w-4 h-4" />
                              </button>
                            </div>
                          </article>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div ref={cardsGridRef} className="max-w-md mx-auto w-full pt-16">
                  {filteredDishes.map((dish) => (
                    <article
                      key={dish.id}
                      onPointerMove={handleSpecularMove}
                      className="liquid-glass specular-card rounded-[32px] px-6 pb-6 pt-20 sm:pt-24 flex flex-col justify-between relative"
                    >
                      <div className="dish-plate-wrap w-36 h-36 sm:w-40 sm:h-40 -top-16 absolute left-1/2 -translate-x-1/2">
                        <img
                          src={dish.img}
                          alt={dish.title[locale]}
                          loading="lazy"
                          width={160}
                          height={160}
                        />
                      </div>
                      <div className="space-y-3 mt-4">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1 text-xs font-bold tabular-nums"
                            style={{ color: '#d97706' }}
                          >
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            <span>{dish.rating}</span>
                          </span>
                          <span
                            className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums inline-flex items-center gap-1"
                            style={{
                              background: 'var(--accent-nutri-soft)',
                              color: 'var(--accent-nutri)',
                            }}
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{dish.ai}% AI</span>
                          </span>
                        </div>
                        <div>
                          <h3 className="text-base font-bold tracking-tight leading-snug">
                            {dish.title[locale]}
                          </h3>
                          <p
                            className="text-xs leading-relaxed mt-1.5"
                            style={{ color: 'var(--lg-ink-secondary)' }}
                          >
                            {dish.desc[locale]}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <span
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold liquid-glass-subtle inline-flex items-center gap-1"
                            style={{ color: 'var(--accent-nutri-leaf)' }}
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            <span>{t.matchPartial}</span>
                          </span>
                          {dish.swap && (
                            <span
                              className="px-2.5 py-1 rounded-full text-[11px] font-medium liquid-glass-subtle"
                              style={{ color: 'var(--lg-ink-muted)' }}
                            >
                              {dish.swap[locale]}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-6 pt-3.5 border-t border-black/5 dark:border-white/10 flex items-center justify-between">
                        <span
                          className="text-sm font-bold tabular-nums inline-flex items-center gap-1.5"
                          style={{ color: 'var(--lg-ink-primary)' }}
                        >
                          <Clock className="w-3.5 h-3.5 opacity-70" />
                          <span>{dish.time}</span>
                          <span
                            className="text-xs font-medium"
                            style={{ color: 'var(--lg-ink-muted)' }}
                          >
                            {t.timeUnit}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenLogin({ tab: 'home' })}
                          className="w-9 h-9 rounded-full btn-liquid-nutri flex items-center justify-center"
                          aria-label={t.openRecipeAria}
                        >
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* Right Arrow */}
              {useSlidingTrack && (
                <button
                  type="button"
                  onClick={() => handleShiftCarousel(1)}
                  className="hidden md:flex w-11 h-11 rounded-full btn-liquid-nutri items-center justify-center shrink-0 group active:scale-90 z-20"
                  aria-label={t.nextAria}
                >
                  <ChevronRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              )}
            </div>

            {/* Apple Liquid Glass Carousel Pagination Pills + Mobile Arrows */}
            {useSlidingTrack && (
              <div className="flex items-center justify-center gap-3 mt-8">
                <button
                  type="button"
                  onClick={() => handleShiftCarousel(-1)}
                  className="flex md:hidden w-10 h-10 rounded-full btn-liquid-nutri items-center justify-center active:scale-90"
                  aria-label={t.prevAria}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full liquid-glass-subtle"
                  role="tablist"
                  aria-label="Carousel slides"
                >
                  {filteredDishes.map((dish, idx) => {
                    const activeIdx =
                      ((carouselOffset % filteredDishes.length) + filteredDishes.length) %
                      filteredDishes.length;
                    const isActive = activeIdx === idx;
                    return (
                      <button
                        key={`dot-${dish.id}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={dish.title[locale]}
                        onClick={() => handleJumpToDishOffset(idx)}
                        className={`h-2 rounded-full transition-all duration-300 ${
                          isActive
                            ? 'w-7 pill-nutri-active'
                            : 'w-2 bg-emerald-950/20 dark:bg-emerald-200/25 hover:bg-emerald-700/40 dark:hover:bg-emerald-200/50'
                        }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleShiftCarousel(1)}
                  className="flex md:hidden w-10 h-10 rounded-full btn-liquid-nutri items-center justify-center active:scale-90"
                  aria-label={t.nextAria}
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ============================================================
             3. FEATURED SPLIT SHOWCASE — VISION AI & OFFLINE ML
             ============================================================ */}
        <section id="vision-ai" className="scroll-mt-20 py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left: Overhead Fresh Raw Ingredients Platter + Accurate Live Vision AI Bounding Boxes */}
            <div className="gsap-vision-bowl lg:col-span-6 flex flex-col items-center">
              <div
                className={`${
                  visionActive ? 'vision-active' : ''
                } relative w-[290px] h-[290px] sm:w-[390px] sm:h-[390px]`}
              >
                {/* Circular Matte Ceramic Platter with Real Fresh Ingredients */}
                <div className="dish-plate-wrap w-full h-full">
                  <img
                    src="/landing/vision-ingredients.jpg"
                    alt="Yangi masalliqlar — Nutri Vision AI"
                    loading="lazy"
                    width={390}
                    height={390}
                    style={{ transform: 'scale(1.16)' }}
                  />
                </div>

                {/* 2x2 SAHI Slicing Grid Overlay (Crisp Emerald Dashed Lines on Matte White Plate) */}
                <div
                  className="vision-sahi-grid absolute inset-0 rounded-full overflow-hidden"
                  aria-hidden="true"
                >
                  <div className="absolute inset-y-0 left-1/2 w-px border-l border-dashed border-emerald-700/35" />
                  <div className="absolute inset-x-0 top-1/2 h-px border-t border-dashed border-emerald-700/35" />
                </div>

                {/* Quadrant 1 (Top-Left): Real Red Tomatoes */}
                <div
                  className="vision-bbox absolute top-[18%] left-[15%] w-[32%] h-[31%] rounded-2xl border-2 border-[#0C9560]/90 bg-[#0C9560]/10"
                  aria-hidden={!visionActive}
                >
                  <span className="absolute -top-6 left-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#064B38]/95 text-white shadow tabular-nums whitespace-nowrap">
                    {t.bboxTomato}
                  </span>
                </div>

                {/* Quadrant 2 (Top-Right): Real Orange Carrots */}
                <div
                  className="vision-bbox absolute top-[14%] left-[51%] w-[34%] h-[35%] rounded-2xl border-2 border-[#72C94C]/95 bg-[#72C94C]/10"
                  style={{ transitionDelay: '70ms' }}
                  aria-hidden={!visionActive}
                >
                  <span className="absolute -top-6 right-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#2F8A33]/95 text-white shadow tabular-nums whitespace-nowrap">
                    {t.bboxCarrot}
                  </span>
                </div>

                {/* Quadrant 3 (Bottom-Left): Real Farm Eggs */}
                <div
                  className="vision-bbox absolute top-[52%] left-[18%] w-[26%] h-[23%] rounded-2xl border-2 border-[#35C978]/95 bg-[#35C978]/10"
                  style={{ transitionDelay: '130ms' }}
                  aria-hidden={!visionActive}
                >
                  <span className="absolute -bottom-6 left-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0C9560]/95 text-white shadow tabular-nums whitespace-nowrap">
                    {t.bboxEgg}
                  </span>
                </div>

                {/* Quadrant 4 (Bottom-Right): Real Green Cucumber */}
                <div
                  className="vision-bbox absolute top-[52%] left-[53%] w-[32%] h-[33%] rounded-2xl border-2 border-[#0C9560]/90 bg-[#0C9560]/10"
                  style={{ transitionDelay: '190ms' }}
                  aria-hidden={!visionActive}
                >
                  <span className="absolute -bottom-6 right-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#064B38]/95 text-white shadow tabular-nums whitespace-nowrap">
                    {t.bboxCucumber}
                  </span>
                </div>

                {/* Circular Metric Badge */}
                <div className="btn-liquid-nutri w-20 h-20 sm:w-24 sm:h-24 rounded-full absolute -bottom-3 -left-2 sm:bottom-2 sm:-left-5 flex flex-col items-center justify-center text-center leading-tight select-none">
                  <span className="text-base sm:text-lg font-extrabold tabular-nums">99.2%</span>
                  <span className="text-[10px] font-semibold opacity-90 tracking-wide">NDCG@5</span>
                </div>
              </div>

              {/* Toggle Pill for Vision Bounding Boxes */}
              <div className="mt-8 inline-flex items-center gap-3 px-4 py-2 rounded-full liquid-glass-strong">
                <span
                  className="text-xs font-semibold"
                  style={{ color: 'var(--lg-ink-secondary)' }}
                >
                  {t.visionToggleLabel}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={visionActive}
                  aria-label={t.visionToggleLabel}
                  onClick={() => setVisionActive((prev) => !prev)}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                    visionActive
                      ? 'bg-emerald-500 justify-end'
                      : 'bg-black/20 dark:bg-white/20 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow transition-transform" />
                </button>
              </div>
            </div>

            {/* Right: Editorial Explanation */}
            <div className="lg:col-span-6 space-y-5">
              <div
                className="gsap-vision-copy inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass text-xs font-semibold"
                style={{ color: 'var(--accent-nutri)' }}
              >
                <span>Vision AI + LightGBM</span>
              </div>

              <h2 className="gsap-vision-copy text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.12]">
                {t.visionTitle}
              </h2>

              <p
                className="gsap-vision-copy text-[15px] leading-relaxed"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {t.visionDescLead}
                <strong style={{ color: 'var(--lg-ink-primary)' }}>YOLO11m + YOLOE-11L</strong>
                {t.visionDescMid}
                <strong style={{ color: 'var(--lg-ink-primary)' }}>LightGBM</strong>
                {t.visionDescEnd}
                (
                <code className="px-1.5 py-0.5 rounded liquid-glass-subtle text-xs">
                  {t.visionSwapExample}
                </code>
                ).
              </p>

              {/* Compact Liquid Glass AI Metrics Strip */}
              <div className="gsap-vision-copy grid grid-cols-3 gap-3 pt-1">
                <div className="liquid-glass rounded-2xl p-3.5 text-center">
                  <div
                    className="text-lg sm:text-xl font-bold tabular-nums"
                    style={{ color: 'var(--accent-nutri)' }}
                  >
                    75.3%
                  </div>
                  <div
                    className="text-[11px] font-medium mt-0.5"
                    style={{ color: 'var(--lg-ink-muted)' }}
                  >
                    mAP@50 Vision
                  </div>
                </div>
                <div className="liquid-glass rounded-2xl p-3.5 text-center">
                  <div
                    className="text-lg sm:text-xl font-bold tabular-nums"
                    style={{ color: 'var(--accent-nutri-leaf)' }}
                  >
                    100%
                  </div>
                  <div
                    className="text-[11px] font-medium mt-0.5"
                    style={{ color: 'var(--lg-ink-muted)' }}
                  >
                    Hit@5 Ranker
                  </div>
                </div>
                <div className="liquid-glass rounded-2xl p-3.5 text-center">
                  <div
                    className="text-lg sm:text-xl font-bold tabular-nums"
                    style={{ color: 'var(--lg-ink-primary)' }}
                  >
                    160+
                  </div>
                  <div
                    className="text-[11px] font-medium mt-0.5"
                    style={{ color: 'var(--lg-ink-muted)' }}
                  >
                    {t.metricRecipes}
                  </div>
                </div>
              </div>

              <div className="gsap-vision-copy pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollToSection('mobile-app')}
                  className="btn-liquid-frosted rounded-full px-6 py-2.5 text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>{t.visionCta}</span>
                  <ArrowRight className="w-4 h-4 opacity-75" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
             4. MOBILE & COOKING MODE SHOWCASE
             ============================================================ */}
        <section id="mobile-app" className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column */}
            <div className="lg:col-span-6 space-y-5">
              <div
                className="gsap-mobile-copy inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass text-xs font-semibold"
                style={{ color: 'var(--accent-nutri)' }}
              >
                <span>ServingScaler • Wake Lock • Telegram Auth</span>
              </div>

              <h2 className="gsap-mobile-copy text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.12]">
                {t.mobileTitle}
              </h2>

              <p
                className="gsap-mobile-copy text-[15px] leading-relaxed"
                style={{ color: 'var(--lg-ink-secondary)' }}
              >
                {t.mobileDesc}
              </p>

              {/* Dual Glass Platform Badges */}
              <div className="gsap-mobile-copy flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenLogin()}
                  onPointerMove={handleSpecularMove}
                  className="liquid-glass-strong specular-card rounded-2xl px-4 py-3 flex items-center gap-3 min-w-[205px] text-left"
                >
                  <div className="w-9 h-9 rounded-xl btn-liquid-nutri flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="leading-tight">
                    <div className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                      {t.badgeWebTitle}
                    </div>
                    <div className="text-xs font-bold">{t.badgeWebSub}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenLogin()}
                  onPointerMove={handleSpecularMove}
                  className="liquid-glass-strong specular-card rounded-2xl px-4 py-3 flex items-center gap-3 min-w-[205px] text-left"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{
                      background: 'linear-gradient(145deg, #0C9560 0%, #064B38 100%)',
                      boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.4)',
                    }}
                  >
                    <TelegramPlaneIcon className="w-4 h-4" />
                  </div>
                  <div className="leading-tight">
                    <div className="text-[11px]" style={{ color: 'var(--lg-ink-muted)' }}>
                      {t.badgeBotTitle}
                    </div>
                    <div className="text-xs font-bold">@{botUsername}</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Right Column: Frosted Apple Liquid Glass iPhone Mockup + Interactive ServingScaler */}
            <div className="lg:col-span-6 flex justify-center">
              <div className="relative w-full max-w-[320px] sm:max-w-[340px]">
                {/* Glass Phone Shell */}
                <div className="gsap-phone-shell phone-shell p-4 pb-6 relative z-10">
                  {/* Dynamic Island Notch */}
                  <div className="w-24 h-5 rounded-full bg-black/85 mx-auto mb-4 flex items-center justify-end px-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400/80" />
                  </div>

                  {/* Phone Top Bar */}
                  <div className="flex items-center justify-between px-1 mb-3">
                    <span
                      className="text-[11px] font-bold tracking-wider uppercase"
                      style={{ color: 'var(--lg-ink-muted)' }}
                    >
                      ServingScaler
                    </span>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                      style={{
                        background: 'var(--accent-nutri-soft)',
                        color: 'var(--accent-nutri)',
                      }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span>Wake Lock</span>
                    </span>
                  </div>

                  {/* Highlighted Nutri Emerald Liquid Glass Recipe Card Inside Phone */}
                  <div
                    className="rounded-[24px] p-4 text-white relative overflow-hidden"
                    style={{
                      background:
                        'linear-gradient(148deg, #064B38 0%, #0C9560 56%, #4BB853 100%)',
                      boxShadow:
                        'inset 0 1.5px 1px rgba(255,255,255,0.42), 0 14px 28px -8px rgba(6,75,56,0.45)',
                    }}
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-white/60 shrink-0 shadow-md">
                        <img
                          src="/landing/plov.jpg"
                          alt={t.phoneDish}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold opacity-90 inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>{t.phoneAiMatch}</span>
                        </div>
                        <div className="text-sm font-bold truncate">{t.phoneDish}</div>
                        <div className="text-[11px] opacity-85 inline-flex items-center gap-1">
                          <span>{t.phoneMeta}</span>
                          <Star className="w-3 h-3 fill-amber-200 text-amber-200" />
                        </div>
                      </div>
                    </div>

                    {/* Interactive ServingScaler Controls */}
                    <div className="rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 px-3 py-2 flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold">{t.servingsLabel}</span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleChangeServings(-1)}
                          disabled={servings <= 1}
                          aria-label="Decrease servings"
                          className="w-7 h-7 rounded-full bg-white/25 hover:bg-white/35 disabled:opacity-40 flex items-center justify-center font-bold text-sm transition active:scale-90"
                        >
                          −
                        </button>
                        <span
                          ref={servingsCountRef}
                          className="text-sm font-extrabold tabular-nums w-5 text-center inline-block"
                        >
                          {servings}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleChangeServings(1)}
                          disabled={servings >= 12}
                          aria-label="Increase servings"
                          className="w-7 h-7 rounded-full bg-white/25 hover:bg-white/35 disabled:opacity-40 flex items-center justify-center font-bold text-sm transition active:scale-90"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Live Scaled Ingredients */}
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between items-center bg-black/10 rounded-xl px-2.5 py-1.5">
                        <span>{t.staples.rice}</span>
                        <span className="font-bold tabular-nums">{servings * 100} g</span>
                      </div>
                      <div className="flex justify-between items-center bg-black/10 rounded-xl px-2.5 py-1.5">
                        <span>{t.staples.beef}</span>
                        <span className="font-bold tabular-nums">{servings * 90} g</span>
                      </div>
                      <div className="flex justify-between items-center bg-black/10 rounded-xl px-2.5 py-1.5">
                        <span>{t.staples.carrot}</span>
                        <span className="font-bold tabular-nums">{servings * 75} g</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Glass Tab Bar Inside Phone */}
                  <div
                    className="mt-4 rounded-full liquid-glass-subtle px-5 py-2.5 flex items-center justify-between"
                    style={{ color: 'var(--lg-ink-muted)' }}
                    aria-hidden="true"
                  >
                    <Home className="w-4 h-4" style={{ color: 'var(--accent-nutri)' }} />
                    <Search className="w-4 h-4" />
                    <Camera className="w-4 h-4" />
                    <Heart className="w-4 h-4" />
                    <User className="w-4 h-4" />
                  </div>
                </div>

                {/* Floating Pop-Out Mini Glass Dish Cards (only on wide xl+ viewports so tablet phone mockup is never obscured) */}
                <div className="gsap-mini-card gsap-float-primary hidden xl:flex liquid-glass-strong rounded-2xl p-2.5 items-center gap-2.5 absolute -left-24 bottom-16 z-20 w-44">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-white/60 shrink-0 shadow">
                    <img
                      src="/landing/soup.jpg"
                      alt={t.miniSoup}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11px] font-bold truncate">{t.miniSoup}</div>
                    <div
                      className="text-[10px] font-semibold inline-flex items-center gap-0.5"
                      style={{ color: 'var(--accent-nutri)' }}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>94% AI</span>
                    </div>
                  </div>
                </div>

                <div className="gsap-mini-card gsap-float-secondary hidden xl:flex liquid-glass-strong rounded-2xl p-2.5 items-center gap-2.5 absolute -right-20 top-20 z-20 w-40">
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-white/60 shrink-0 shadow">
                    <img
                      src="/landing/manti.jpg"
                      alt={t.miniManti}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className="text-[11px] font-bold truncate">{t.miniManti}</div>
                    <div
                      className="text-[10px] font-semibold inline-flex items-center gap-0.5"
                      style={{ color: 'var(--accent-nutri-leaf)' }}
                    >
                      <span>{t.miniMantiMeta}</span>
                      <Star className="w-2.5 h-2.5 fill-current" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
             5. OUR SERVICES — 4 FROSTED LIQUID GLASS TILES
             ============================================================ */}
        <section id="services" className="py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-10 sm:mb-12 space-y-2">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em]">
                {t.servicesTitle}
              </h2>
              <p className="text-sm" style={{ color: 'var(--lg-ink-secondary)' }}>
                {t.servicesSub}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-stretch">
              {[
                {
                  icon: Camera,
                  color: 'var(--accent-nutri)',
                  title: t.srv1T,
                  desc: t.srv1D,
                },
                {
                  icon: Sparkles,
                  color: 'var(--accent-nutri-leaf)',
                  title: t.srv2T,
                  desc: t.srv2D,
                },
                {
                  icon: Timer,
                  color: 'var(--accent-nutri)',
                  title: t.srv3T,
                  desc: t.srv3D,
                },
                {
                  icon: Globe,
                  color: 'var(--accent-nutri-leaf)',
                  title: t.srv4T,
                  desc: t.srv4D,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    onPointerMove={handleSpecularMove}
                    className="gsap-service-tile liquid-glass specular-card rounded-[26px] p-6 text-center flex flex-col items-center gap-3"
                  >
                    <div
                      className="w-12 h-12 rounded-2xl liquid-glass-strong flex items-center justify-center"
                      style={{ color: item.color }}
                    >
                      <Icon className="w-6 h-6" strokeWidth={1.9} />
                    </div>
                    <h3 className="text-sm font-bold">{item.title}</h3>
                    <p
                      className="text-xs leading-relaxed"
                      style={{ color: 'var(--lg-ink-muted)' }}
                    >
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============================================================
             6. GROUNDED FROSTED GLASS FOOTER
             ============================================================ */}
        <footer className="mt-auto pt-10 px-4 sm:px-6 lg:px-8 pb-6">
          <div
            className="gsap-footer max-w-6xl mx-auto rounded-[32px] p-7 sm:p-10 text-white/95 border border-white/25 backdrop-blur-2xl shadow-2xl"
            style={{ background: 'var(--lg-footer-bg)' }}
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              {/* Brand & Bot Pill */}
              <div className="md:col-span-4 space-y-3">
                <img
                  src="/nutri-logo-dark.png"
                  alt="Nutri AI"
                  className="h-8 w-auto object-contain select-none"
                />
                <p className="text-xs text-white/80 leading-relaxed max-w-xs">{t.footerAbout}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenLogin()}
                    className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-medium transition inline-flex items-center gap-1.5"
                  >
                    <TelegramPlaneIcon className="w-3 h-3" />
                    <span>@{botUsername}</span>
                  </button>
                  <span className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-medium">
                    UZ / RU / EN
                  </span>
                </div>
              </div>

              {/* Quick Dish Search Bar -> opens Login Modal & searches right after login */}
              <div className="md:col-span-5 space-y-3">
                <div className="text-sm font-semibold">{t.footerSearchT}</div>
                <form
                  onSubmit={handleFooterSubmit}
                  className="flex items-center gap-2 p-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md"
                >
                  <input
                    type="text"
                    value={footerQuery}
                    onChange={(e) => {
                      setFooterQuery(e.target.value);
                      if (footerError) setFooterError(null);
                    }}
                    placeholder={t.footerPlaceholder}
                    className="flex-1 bg-transparent px-3.5 py-1.5 text-xs text-white placeholder-white/70 focus:outline-none min-w-0"
                  />
                  <button
                    type="submit"
                    className="btn-liquid-nutri rounded-full px-4 py-1.5 text-xs font-semibold shrink-0"
                  >
                    {t.footerBtn}
                  </button>
                </form>
                {footerError && <div className="text-[11px] text-amber-200">{footerError}</div>}
              </div>

              {/* Links */}
              <div className="md:col-span-3 grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-white">{t.footerCol1}</div>
                  <div className="space-y-1.5 text-white/75 flex flex-col items-start">
                    <button
                      type="button"
                      onClick={() => onOpenLogin({ tab: 'home' })}
                      className="hover:text-white transition"
                    >
                      Web App
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLogin({ tab: 'search' })}
                      className="hover:text-white transition"
                    >
                      Vision AI
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLogin({ tab: 'home' })}
                      className="hover:text-white transition"
                    >
                      My Recipes
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="font-semibold text-white">{t.footerCol2}</div>
                  <div className="space-y-1.5 text-white/75">
                    <div>YOLO11m</div>
                    <div>YOLOE-11L</div>
                    <div>LightGBM</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/70">
              <span>{t.footerCopy}</span>
              <span>{t.footerStack}</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
