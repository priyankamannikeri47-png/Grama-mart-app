import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Mic,
  MicOff,
  Send,
  X,
  Minus,
  RotateCcw,
  Volume2,
  VolumeX,
  MessageCircle,
  Square,
  AudioLines,
  Plus,
  ShoppingBag,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { Product, Shop, Offer, OrderRecord, LocationInfo, UserProfile } from '../data/catalog';
import { GroceryImage } from './GroceryImage';

type AssistantLang = 'en-IN' | 'kn-IN' | 'hi-IN';
type VoiceState = 'idle' | 'requesting' | 'listening' | 'processing' | 'speaking' | 'error';

interface AssistantAction {
  type: 'add_to_cart' | 'navigate' | 'filter_category';
  productId?: number;
  qty?: number;
  view?: string;
  category?: string;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  time: string;
  products?: Product[];
  isError?: boolean;
}

interface CartDetailedItem {
  id: number;
  name: string;
  qty: number;
  price: number;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export interface FloatingAssistantProps {
  products: Product[];
  shops: Shop[];
  offers: Offer[];
  orders: OrderRecord[];
  cartItems: CartDetailedItem[];
  location: LocationInfo;
  user: UserProfile;
  getItemQty: (productId: number) => number;
  onAddToCart: (productId: number) => void;
  onDecrementCart: (productId: number) => void;
  onNavigate: (view: string) => void;
  onFilterCategory: (category: string) => void;
  onShowToast: (msg: string) => void;
}

const WELCOME_TEXT: Record<AssistantLang, string> = {
  'en-IN': 'Namaskara! Welcome to Grama Mart. Ask me to find groceries, compare prices, check nearby shops, add items to your cart, or track your order.',
  'kn-IN': 'ನಮಸ್ಕಾರ! ಗ್ರಾಮ ಮಾರ್ಟ್‌ಗೆ ಸ್ವಾಗತ. ದಿನಸಿ ಹುಡುಕಲು, ಬೆಲೆ ತಿಳಿಯಲು, ಹತ್ತಿರದ ಅಂಗಡಿ ನೋಡಲು, ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಲು ಅಥವಾ ಆರ್ಡರ್ ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಕೇಳಿ.',
  'hi-IN': 'नमस्कार! ग्राम मार्ट में आपका स्वागत है। किराना खोजने, कीमत जानने, नजदीकी दुकानें देखने, कार्ट में जोड़ने या ऑर्डर ट्रैक करने के लिए पूछें।',
};

const SUGGESTION_CHIPS: Record<AssistantLang, string[]> = {
  'en-IN': ['Show rice available', 'Nearby shops', 'Add milk', 'Current offers', 'Track my order', 'Fresh vegetables'],
  'kn-IN': ['ಅಕ್ಕಿ ತೋರಿಸಿ', 'ಹತ್ತಿರದ ಅಂಗಡಿಗಳು', 'ಹಾಲು ಸೇರಿಸಿ', 'ಆಫರ್‌ಗಳು', 'ಆರ್ಡರ್ ಟ್ರ್ಯಾಕ್'],
  'hi-IN': ['चावल दिखाओ', 'नजदीकी दुकानें', 'दूध जोड़ो', 'ऑफ़र दिखाओ', 'ऑर्डर ट्रैक करें'],
};

const UI_COPY: Record<
  AssistantLang,
  {
    placeholder: string;
    cleared: string;
    requesting: string;
    listening: string;
    processing: string;
    speaking: string;
    ready: string;
    tapToSpeak: string;
    stop: string;
    openChat: string;
    inStock: string;
    outOfStock: string;
    add: string;
    noSpeechSupport: string;
    micDenied: string;
    micNotFound: string;
    noSpeechHeard: string;
  }
> = {
  'en-IN': {
    placeholder: 'Ask about rice, milk, offers...',
    cleared: 'Chat cleared. How can I help you shop today?',
    requesting: 'Requesting microphone...',
    listening: 'Listening... speak now',
    processing: 'Thinking with Grama Mart AI...',
    speaking: 'Speaking response...',
    ready: 'Ready to listen',
    tapToSpeak: 'Tap to speak',
    stop: 'Stop',
    openChat: 'Open in Chat',
    inStock: 'In stock',
    outOfStock: 'Out of stock',
    add: 'ADD',
    noSpeechSupport: 'Voice input is not supported in this browser. Please type your message in Chat.',
    micDenied: 'Microphone permission was denied. Allow mic access in your browser settings and try again.',
    micNotFound: 'No microphone was detected on this device.',
    noSpeechHeard: 'Did not catch that. Tap the mic and try speaking again.',
  },
  'kn-IN': {
    placeholder: 'ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ (ಅಕ್ಕಿ, ಹಾಲು, ಆಫರ್)...',
    cleared: 'ಚಾಟ್ ತೆರವುಗೊಳಿಸಲಾಗಿದೆ. ನಾನು ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?',
    requesting: 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ಪಡೆಯುತ್ತಿದೆ...',
    listening: 'ಕೇಳುತ್ತಿದೆ... ಈಗ ಮಾತನಾಡಿ',
    processing: 'ಗ್ರಾಮ ಮಾರ್ಟ್ AI ಯೋಚಿಸುತ್ತಿದೆ...',
    speaking: 'ಉತ್ತರ ಓದುತ್ತಿದೆ...',
    ready: 'ಮಾತನಾಡಲು ಸಿದ್ಧ',
    tapToSpeak: 'ಮಾತನಾಡಲು ಒತ್ತಿ',
    stop: 'ನಿಲ್ಲಿಸಿ',
    openChat: 'ಚಾಟ್ ತೆರೆಯಿರಿ',
    inStock: 'ಲಭ್ಯವಿದೆ',
    outOfStock: 'ಲಭ್ಯವಿಲ್ಲ',
    add: 'ಸೇರಿಸಿ',
    noSpeechSupport: 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಬೆಂಬಲಿಸುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು ಚಾಟ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ.',
    micDenied: 'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ನಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ.',
    micNotFound: 'ಈ ಸಾಧನದಲ್ಲಿ ಮೈಕ್ರೊಫೋನ್ ಪತ್ತೆಯಾಗಿಲ್ಲ.',
    noSpeechHeard: 'ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
  'hi-IN': {
    placeholder: 'हिंदी में पूछें (चावल, दूध, ऑफ़र)...',
    cleared: 'चैट साफ हो गई। आज मैं आपकी क्या मदद करूँ?',
    requesting: 'माइक्रोफ़ोन अनुमति ले रहा है...',
    listening: 'सुन रहा हूँ... अब बोलिए',
    processing: 'ग्राम मार्ट AI सोच रहा है...',
    speaking: 'जवाब बोल रहा है...',
    ready: 'सुनने के लिए तैयार',
    tapToSpeak: 'बोलने के लिए टैप करें',
    stop: 'रोकें',
    openChat: 'चैट खोलें',
    inStock: 'उपलब्ध',
    outOfStock: 'उपलब्ध नहीं',
    add: 'जोड़ें',
    noSpeechSupport: 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया चैट में टाइप करें।',
    micDenied: 'माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र सेटिंग में अनुमति दें।',
    micNotFound: 'इस डिवाइस पर माइक्रोफ़ोन नहीं मिला।',
    noSpeechHeard: 'स्पष्ट सुनाई नहीं दिया। कृपया फिर से बोलें।',
  },
};

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function nowLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function makeMsgId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function FloatingAssistant({
  products,
  shops,
  offers,
  orders,
  cartItems,
  location,
  user,
  getItemQty,
  onAddToCart,
  onDecrementCart,
  onNavigate,
  onFilterCategory,
  onShowToast,
}: FloatingAssistantProps) {
  const [panelMode, setPanelMode] = useState<'none' | 'chat' | 'voice'>('none');
  const [chatMinimized, setChatMinimized] = useState(false);
  const [lang, setLang] = useState<AssistantLang>('en-IN');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Voice specific state
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [isListeningChat, setIsListeningChat] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [lastVoiceQuestion, setLastVoiceQuestion] = useState('');
  const [lastVoiceAnswer, setLastVoiceAnswer] = useState('');
  const [lastVoiceProducts, setLastVoiceProducts] = useState<Product[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'bot',
      text: WELCOME_TEXT['en-IN'],
      time: 'Now',
    },
  ]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalTranscriptRef = useRef('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const copy = UI_COPY[lang];

  // Auto-scroll chat history
  useEffect(() => {
    if (panelMode === 'chat' && !chatMinimized) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isProcessing, panelMode, chatMinimized]);

  // Keep welcome message updated if user switches language before first turn
  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ ...prev[0], text: WELCOME_TEXT[lang] }]
        : prev
    );
  }, [lang]);

  // Stop speech and recognition cleanly on unmount
  const stopAllAudio = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      recognitionRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsListeningChat(false);
    setVoiceState((prev) => (prev === 'listening' || prev === 'speaking' || prev === 'requesting' ? 'idle' : prev));
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  // Speak response aloud in selected language with graceful voice fallback
  const speakText = useCallback(
    (text: string, fromVoicePanel: boolean) => {
      if (!soundEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        if (fromVoicePanel) setVoiceState('idle');
        return;
      }
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*#_`]/g, ' ').trim();
      if (!cleaned) {
        if (fromVoicePanel) setVoiceState('idle');
        return;
      }

      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = lang;
      utterance.rate = 0.98;
      utterance.pitch = 1;

      const voices = window.speechSynthesis.getVoices();
      const exactMatch = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
      const prefix = lang.split('-')[0].toLowerCase();
      const langPrefixMatch = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      const fallbackIndian = voices.find((v) => v.lang.toLowerCase().includes('in'));
      if (exactMatch) utterance.voice = exactMatch;
      else if (langPrefixMatch) utterance.voice = langPrefixMatch;
      else if (prefix === 'en' && fallbackIndian) utterance.voice = fallbackIndian;

      utterance.onstart = () => {
        if (fromVoicePanel) setVoiceState('speaking');
      };
      utterance.onend = () => {
        if (fromVoicePanel) setVoiceState('idle');
      };
      utterance.onerror = () => {
        if (fromVoicePanel) setVoiceState('idle');
      };

      if (fromVoicePanel) setVoiceState('speaking');
      window.speechSynthesis.speak(utterance);
    },
    [lang, soundEnabled]
  );

  // Execute real UI actions returned by the shared Gemini backend
  const executeActions = useCallback(
    (actions: AssistantAction[]) => {
      for (const action of actions) {
        if (action.type === 'add_to_cart' && typeof action.productId === 'number') {
          const exists = products.find((p) => p.id === action.productId);
          if (exists && exists.stock) {
            const count = Math.min(10, Math.max(1, action.qty || 1));
            for (let i = 0; i < count; i++) {
              onAddToCart(action.productId);
            }
          }
        } else if (action.type === 'filter_category' && action.category) {
          onFilterCategory(action.category);
          onNavigate('products');
        } else if (action.type === 'navigate' && action.view) {
          const validViews = ['home', 'products', 'categories', 'shops', 'map', 'offers', 'orders', 'cart'];
          if (validViews.includes(action.view)) {
            onNavigate(action.view);
          }
        }
      }
    },
    [products, onAddToCart, onFilterCategory, onNavigate]
  );

  // Shared Gemini AI backend call for BOTH Chat and Voice
  const sendToAssistant = useCallback(
    async (rawText: string, source: 'chat' | 'voice') => {
      const query = rawText.trim();
      if (!query) return;

      const userMsg: ChatMessage = {
        id: makeMsgId(),
        sender: 'user',
        text: query,
        time: nowLabel(),
      };

      const historySnapshot = messages
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-8)
        .map((m) => ({
          role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
          text: m.text,
        }));

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setIsProcessing(true);

      if (source === 'voice') {
        setLastVoiceQuestion(query);
        setLastVoiceAnswer('');
        setLastVoiceProducts([]);
        setVoiceError('');
        setVoiceState('processing');
      }

      try {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: query,
            language: lang,
            history: historySnapshot,
            context: {
              products: products.map((p) => ({
                id: p.id,
                name: p.name,
                brand: p.brand,
                category: p.category,
                price: p.price,
                mrp: p.mrp,
                unit: p.unit,
                stock: p.stock,
                stockQty: p.stockQty,
                shop: p.shop,
                distanceKm: p.distanceKm,
              })),
              shops: shops.map((s) => ({
                name: s.name,
                area: s.area,
                deliveryTime: s.deliveryTime,
                rating: s.rating,
                distanceKm: s.distanceKm,
                isDeliverable: s.isDeliverable,
              })),
              offers: offers.map((o) => ({
                code: o.code,
                title: o.title,
                discountPct: o.discountPct,
                minOrder: o.minOrder,
                validTill: o.validTill,
              })),
              orders: orders.slice(0, 6).map((o) => ({
                id: o.id,
                date: o.date,
                total: o.total,
                status: o.status,
                items: o.items,
                shop: o.shop,
              })),
              cart: cartItems.map((c) => ({
                name: c.name,
                qty: c.qty,
                price: c.price,
              })),
              location: {
                city: location.city,
                locality: location.locality,
                district: location.district,
                state: location.state,
              },
              user: {
                name: user.name,
                role: user.role,
              },
            },
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Could not reach Grama Mart AI. Please try again.');
        }

        const replyText =
          typeof data.reply === 'string' && data.reply.trim()
            ? data.reply.trim()
            : 'I could not generate a reply. Please try asking again.';

        const recIds: number[] = Array.isArray(data.recommendedProductIds)
          ? data.recommendedProductIds
          : [];
        const matchedProducts = recIds
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p))
          .slice(0, 4);

        const actions: AssistantAction[] = Array.isArray(data.actions) ? data.actions : [];
        if (actions.length > 0) {
          executeActions(actions);
        }

        const botMsg: ChatMessage = {
          id: makeMsgId(),
          sender: 'bot',
          text: replyText,
          time: nowLabel(),
          products: matchedProducts,
        };
        setMessages((prev) => [...prev, botMsg]);

        if (source === 'voice') {
          setLastVoiceAnswer(replyText);
          setLastVoiceProducts(matchedProducts);
          speakText(replyText, true);
        } else if (soundEnabled) {
          speakText(replyText, false);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to reach Grama Mart AI right now. Please try again.';
        setMessages((prev) => [
          ...prev,
          {
            id: makeMsgId(),
            sender: 'bot',
            text: msg,
            time: nowLabel(),
            isError: true,
          },
        ]);
        if (source === 'voice') {
          setVoiceError(msg);
          setVoiceState('error');
        }
      } finally {
        setIsProcessing(false);
      }
    },
    [
      messages,
      lang,
      products,
      shops,
      offers,
      orders,
      cartItems,
      location,
      user,
      executeActions,
      speakText,
      soundEnabled,
    ]
  );

  // Start real speech recognition (shared for both Voice popover & Chat inline mic)
  const startSpeechRecognition = useCallback(
    async (target: 'voice' | 'chat') => {
      const SpeechRec = getSpeechRecognitionCtor();
      if (!SpeechRec) {
        const msg = copy.noSpeechSupport;
        if (target === 'voice') {
          setVoiceError(msg);
          setVoiceState('error');
        } else {
          onShowToast(msg);
        }
        return;
      }

      // Stop any ongoing speech or recognition first
      stopAllAudio();
      setVoiceError('');
      setLiveTranscript('');
      finalTranscriptRef.current = '';

      if (target === 'voice') {
        setVoiceState('requesting');
      }

      // Explicitly request microphone permission if supported so permission denial is handled cleanly
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((track) => track.stop());
        } catch (err: unknown) {
          const name = (err as { name?: string })?.name || '';
          const msg =
            name === 'NotFoundError' || name === 'DevicesNotFoundError'
              ? copy.micNotFound
              : copy.micDenied;
          if (target === 'voice') {
            setVoiceError(msg);
            setVoiceState('error');
          } else {
            onShowToast(msg);
          }
          return;
        }
      }

      try {
        const recognition = new SpeechRec();
        recognition.lang = lang;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognition.continuous = false;
        recognitionRef.current = recognition;

        recognition.onstart = () => {
          if (target === 'voice') setVoiceState('listening');
          else setIsListeningChat(true);
        };

        recognition.onresult = (event) => {
          let interim = '';
          let finalText = finalTranscriptRef.current;

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res[0]?.transcript || '';
            if (res.isFinal) {
              finalText += piece;
            } else {
              interim += piece;
            }
          }

          finalTranscriptRef.current = finalText;
          const combined = (finalText + interim).trim();
          if (target === 'voice') {
            setLiveTranscript(combined);
          } else {
            setInput(combined);
          }
        };

        recognition.onerror = (event) => {
          const code = event?.error || '';
          if (code === 'aborted') return;

          const errText =
            code === 'not-allowed' || code === 'service-not-allowed'
              ? copy.micDenied
              : code === 'audio-capture'
              ? copy.micNotFound
              : copy.noSpeechHeard;

          if (target === 'voice') {
            setVoiceError(errText);
            setVoiceState('error');
          } else {
            setIsListeningChat(false);
            onShowToast(errText);
          }
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          const captured = finalTranscriptRef.current.trim();
          finalTranscriptRef.current = '';

          if (target === 'chat') {
            setIsListeningChat(false);
            if (captured) {
              setInput('');
              void sendToAssistant(captured, 'chat');
            }
          } else {
            if (captured) {
              setLiveTranscript('');
              void sendToAssistant(captured, 'voice');
            } else {
              setVoiceState((prev) => (prev === 'listening' || prev === 'requesting' ? 'idle' : prev));
            }
          }
        };

        recognition.start();
      } catch {
        const msg = copy.noSpeechSupport;
        if (target === 'voice') {
          setVoiceError(msg);
          setVoiceState('error');
        } else {
          onShowToast(msg);
        }
      }
    },
    [lang, copy, stopAllAudio, sendToAssistant, onShowToast]
  );

  // Stop listening early (preserving captured transcript if available)
  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsListeningChat(false);
    setVoiceState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  // Button 1 click handler (Yellow Voice Button on LEFT)
  const handleVoiceFabClick = () => {
    if (panelMode === 'voice') {
      if (voiceState === 'listening' || voiceState === 'requesting' || voiceState === 'speaking') {
        stopAllAudio();
      } else {
        setPanelMode('none');
      }
      return;
    }
    stopAllAudio();
    setChatMinimized(false);
    setPanelMode('voice');
    setVoiceError('');
    setLiveTranscript('');
    void startSpeechRecognition('voice');
  };

  // Button 2 click handler (Dark Green/Black Chat Button on RIGHT)
  const handleChatFabClick = () => {
    if (panelMode === 'chat' && !chatMinimized) {
      setPanelMode('none');
      return;
    }
    stopAllAudio();
    setChatMinimized(false);
    setPanelMode('chat');
  };

  const clearChat = () => {
    stopAllAudio();
    setMessages([
      {
        id: 'welcome',
        sender: 'bot',
        text: copy.cleared,
        time: 'Now',
      },
    ]);
    setLastVoiceQuestion('');
    setLastVoiceAnswer('');
    setLastVoiceProducts([]);
  };

  const voiceStatusLabel =
    voiceState === 'requesting'
      ? copy.requesting
      : voiceState === 'listening'
      ? copy.listening
      : voiceState === 'processing'
      ? copy.processing
      : voiceState === 'speaking'
      ? copy.speaking
      : voiceState === 'error'
      ? voiceError || copy.noSpeechHeard
      : copy.ready;

  const isVoiceActuallyListening = voiceState === 'listening' || isListeningChat;

  const renderInlineProductCard = (prod: Product, compact = false) => {
    const qty = getItemQty(prod.id);
    return (
      <div
        key={prod.id}
        className={`flex items-center gap-2.5 bg-white border border-[#E5E7EB] rounded-xl ${
          compact ? 'p-2' : 'p-2.5'
        }`}
      >
        <div className="w-11 h-11 rounded-lg bg-[#F7F7F7] overflow-hidden shrink-0">
          <GroceryImage
            src={prod.image}
            fallbackSrc={prod.fallbackImage}
            alt={prod.name}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-semibold text-[#1F1F1F] leading-tight truncate">
            {prod.name}
          </p>
          <p className="text-[10.5px] text-[#666666] truncate mt-0.5">
            {prod.unit} · {prod.shop}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[12px] font-bold text-[#1F1F1F] tabular-nums">₹{prod.price}</span>
            {prod.mrp > prod.price && (
              <span className="text-[10px] text-[#888888] line-through tabular-nums">₹{prod.mrp}</span>
            )}
            <span
              className={`text-[9.5px] font-semibold ${
                prod.stock ? 'text-[#0C831F]' : 'text-red-600'
              }`}
            >
              {prod.stock ? copy.inStock : copy.outOfStock}
            </span>
          </div>
        </div>
        {prod.stock ? (
          qty === 0 ? (
            <button
              type="button"
              onClick={() => onAddToCart(prod.id)}
              className="h-7 px-2.5 rounded-md border border-[#0C831F] bg-[#E8F5E9]/50 hover:bg-[#0C831F] text-[#0C831F] hover:text-white text-[11px] font-bold transition-colors shrink-0"
            >
              {copy.add}
            </button>
          ) : (
            <div className="h-7 rounded-md bg-[#0C831F] text-white inline-flex items-center shrink-0 overflow-hidden">
              <button
                type="button"
                onClick={() => onDecrementCart(prod.id)}
                aria-label={`Remove one ${prod.name}`}
                className="w-6 h-full flex items-center justify-center hover:bg-[#096818]"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-[11px] font-bold px-1 tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => onAddToCart(prod.id)}
                aria-label={`Add one more ${prod.name}`}
                className="w-6 h-full flex items-center justify-center hover:bg-[#096818]"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )
        ) : null}
      </div>
    );
  };

  return (
    <div className="fixed right-4 bottom-[74px] md:bottom-5 md:right-5 z-[900] flex flex-col items-end gap-3 pointer-events-none">
      {/* ========================================================= */}
      {/* VOICE ASSISTANT COMPACT POPOVER                           */}
      {/* ========================================================= */}
      {panelMode === 'voice' && (
        <div className="pointer-events-auto w-[315px] sm:w-[348px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-175px)] bg-white border border-[#E5E7EB] rounded-2xl shadow-[0_18px_48px_rgba(0,0,0,0.22)] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-[#102418] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-full bg-[#F8CB46] text-[#111111] flex items-center justify-center shrink-0">
                <Mic className="w-3.5 h-3.5 stroke-[2.4]" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold leading-tight truncate">Grama Mart Voice</p>
                <p className="text-[10px] text-[#F8CB46] font-medium leading-tight">Live AI Assistant</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as AssistantLang)}
                aria-label="Voice assistant language"
                className="bg-white/15 text-white text-[10.5px] font-semibold rounded-md px-1.5 py-1 outline-none border border-white/25 cursor-pointer"
              >
                <option value="en-IN" className="text-[#1F1F1F]">EN</option>
                <option value="kn-IN" className="text-[#1F1F1F]">ಕನ್ನಡ</option>
                <option value="hi-IN" className="text-[#1F1F1F]">हिंदी</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  if (soundEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                    if (voiceState === 'speaking') setVoiceState('idle');
                  }
                  setSoundEnabled((s) => !s);
                }}
                aria-label={soundEnabled ? 'Mute voice' : 'Unmute voice'}
                title={soundEnabled ? 'Mute voice' : 'Unmute voice'}
                className="p-1.5 rounded-md hover:bg-white/15 text-white"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  setPanelMode('none');
                }}
                aria-label="Close voice assistant"
                className="p-1.5 rounded-md hover:bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-4 flex flex-col items-center text-center overflow-y-auto space-y-3">
            {/* Active Voice Control Orb */}
            <button
              type="button"
              onClick={() => {
                if (voiceState === 'listening' || voiceState === 'requesting' || voiceState === 'speaking') {
                  stopListening();
                } else if (voiceState !== 'processing') {
                  void startSpeechRecognition('voice');
                }
              }}
              aria-label={voiceState === 'listening' ? 'Stop listening' : 'Start speaking'}
              className={`w-16 h-16 rounded-full flex items-center justify-center transition-all duration-150 ${
                voiceState === 'listening'
                  ? 'bg-[#F8CB46] text-[#111111] gm-voice-listening scale-105'
                  : voiceState === 'processing'
                  ? 'bg-[#102418] text-[#F8CB46]'
                  : voiceState === 'speaking'
                  ? 'bg-[#0C831F] text-white'
                  : voiceState === 'error'
                  ? 'bg-red-50 text-red-600 border-2 border-red-300'
                  : 'bg-[#F8CB46] hover:bg-[#EAB92C] text-[#111111] shadow-md hover:scale-105'
              }`}
            >
              {voiceState === 'processing' ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : voiceState === 'listening' ? (
                <AudioLines className="w-7 h-7" />
              ) : voiceState === 'speaking' ? (
                <Volume2 className="w-7 h-7" />
              ) : voiceState === 'error' ? (
                <AlertCircle className="w-7 h-7" />
              ) : (
                <Mic className="w-7 h-7 stroke-[2.2]" />
              )}
            </button>

            <div className="w-full space-y-1">
              <p
                className={`text-[12.5px] font-bold leading-snug ${
                  voiceState === 'error'
                    ? 'text-red-600'
                    : voiceState === 'listening'
                    ? 'text-[#9A6B00]'
                    : voiceState === 'speaking'
                    ? 'text-[#0C831F]'
                    : 'text-[#1F1F1F]'
                }`}
              >
                {voiceStatusLabel}
              </p>
              {liveTranscript && (
                <p className="text-[12.5px] text-[#1F1F1F] bg-[#FFF8E1] border border-[#F8CB46]/50 rounded-xl px-3 py-2 italic">
                  “{liveTranscript}”
                </p>
              )}
            </div>

            {/* Spoken Question + AI Response */}
            {(lastVoiceQuestion || lastVoiceAnswer) && (
              <div className="w-full text-left space-y-2 pt-1 border-t border-[#EFEFEF]">
                {lastVoiceQuestion && (
                  <p className="text-[11.5px] text-[#555555]">
                    <span className="font-bold text-[#1F1F1F]">You: </span>
                    {lastVoiceQuestion}
                  </p>
                )}
                {lastVoiceAnswer && (
                  <p className="text-[12.5px] text-[#1F1F1F] bg-[#F5F7F5] border border-[#E5EAE5] rounded-xl px-3 py-2 leading-relaxed">
                    {lastVoiceAnswer}
                  </p>
                )}
                {lastVoiceProducts.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {lastVoiceProducts.map((p) => renderInlineProductCard(p, true))}
                  </div>
                )}
              </div>
            )}

            {/* Quick Voice Prompts */}
            {!lastVoiceQuestion && voiceState === 'idle' && (
              <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                {SUGGESTION_CHIPS[lang].slice(0, 3).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void sendToAssistant(chip, 'voice')}
                    className="text-[11px] font-semibold text-[#102418] bg-[#FFF8E1] border border-[#F8CB46]/60 hover:bg-[#F8CB46]/30 px-2.5 py-1 rounded-full transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            {/* Controls Row */}
            <div className="w-full flex items-center justify-between gap-2 pt-2 border-t border-[#EFEFEF]">
              <button
                type="button"
                onClick={() => {
                  if (voiceState === 'listening' || voiceState === 'requesting' || voiceState === 'speaking') {
                    stopListening();
                  } else {
                    void startSpeechRecognition('voice');
                  }
                }}
                disabled={voiceState === 'processing'}
                className={`flex-1 h-9 rounded-lg text-[12px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 ${
                  voiceState === 'listening' || voiceState === 'requesting' || voiceState === 'speaking'
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-[#F8CB46] hover:bg-[#EAB92C] text-[#111111]'
                }`}
              >
                {voiceState === 'listening' || voiceState === 'requesting' || voiceState === 'speaking' ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    {copy.stop}
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    {copy.tapToSpeak}
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  setChatMinimized(false);
                  setPanelMode('chat');
                }}
                className="h-9 px-3 rounded-lg bg-[#102418] hover:bg-[#0B331C] text-white text-[11.5px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {copy.openChat}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CHAT ASSISTANT MINIMIZED BAR                              */}
      {/* ========================================================= */}
      {panelMode === 'chat' && chatMinimized && (
        <div
          onClick={() => setChatMinimized(false)}
          className="pointer-events-auto flex items-center gap-2.5 bg-[#102418] text-white rounded-full pl-3 pr-2 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.28)] cursor-pointer hover:bg-[#0B331C] transition-colors"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-[#F8CB46]" />
          <span className="text-[12.5px] font-semibold whitespace-nowrap">Grama Mart Assistant</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPanelMode('none');
            }}
            aria-label="Close chat"
            className="p-1 text-white/80 hover:text-white rounded-full"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* CHAT ASSISTANT FLOATING WINDOW                            */}
      {/* ========================================================= */}
      {panelMode === 'chat' && !chatMinimized && (
        <div className="pointer-events-auto w-[340px] sm:w-[380px] max-w-[calc(100vw-24px)] h-[485px] max-h-[calc(100vh-175px)] bg-white border border-[#E5E7EB] rounded-2xl shadow-[0_18px_50px_rgba(0,0,0,0.22)] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-[#102418] text-white px-3.5 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#F8CB46] text-[#111111] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-4 h-4 stroke-[2.3]" />
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold leading-tight truncate">Grama Mart Assistant</p>
                <p className="text-[10px] text-white/75 leading-tight truncate">
                  {location.city} · Live Grocery AI
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as AssistantLang)}
                aria-label="Chat language"
                className="bg-white/15 text-white text-[10.5px] font-semibold rounded-md px-1.5 py-1 outline-none border border-white/25 cursor-pointer mr-0.5"
              >
                <option value="en-IN" className="text-[#1F1F1F]">EN</option>
                <option value="kn-IN" className="text-[#1F1F1F]">ಕನ್ನಡ</option>
                <option value="hi-IN" className="text-[#1F1F1F]">हिंदी</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  if (soundEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setSoundEnabled((s) => !s);
                }}
                aria-label={soundEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                title={soundEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                className="p-1.5 rounded-md hover:bg-white/15 text-white"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={clearChat}
                aria-label="Clear chat"
                title="Clear chat"
                className="p-1.5 rounded-md hover:bg-white/15 text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setChatMinimized(true)}
                aria-label="Minimize chat"
                title="Minimize"
                className="p-1.5 rounded-md hover:bg-white/15 text-white"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  setPanelMode('none');
                }}
                aria-label="Close chat"
                title="Close"
                className="p-1.5 rounded-md hover:bg-white/15 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto bg-[#F8F9F8] p-3.5 space-y-3">
            {messages.map((msg, idx) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] px-3 py-2 text-[12.5px] leading-relaxed whitespace-pre-line ${
                    msg.sender === 'user'
                      ? 'bg-[#102418] text-white rounded-2xl rounded-tr-sm font-medium'
                      : msg.isError
                      ? 'bg-red-50 text-red-700 border border-red-200 rounded-2xl rounded-tl-sm'
                      : 'bg-white text-[#1F1F1F] border border-[#E5E7EB] rounded-2xl rounded-tl-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Inline Real Product Cards */}
                {msg.products && msg.products.length > 0 && (
                  <div className="w-full max-w-[94%] space-y-1.5 mt-2">
                    {msg.products.map((prod) => renderInlineProductCard(prod))}
                  </div>
                )}

                <span className="text-[10px] text-[#888888] mt-1 px-1">{msg.time}</span>

                {idx === 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {SUGGESTION_CHIPS[lang].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => void sendToAssistant(chip, 'chat')}
                        className="bg-white border border-[#0C831F]/35 text-[#0C831F] hover:bg-[#E8F5E9] text-[11px] font-semibold px-2.5 py-1 rounded-full transition-colors"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isProcessing && (
              <div className="flex items-start">
                <div className="bg-white border border-[#E5E7EB] rounded-2xl rounded-tl-sm px-3.5 py-2.5 inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0C831F] gm-typing-dot" />
                  <span
                    className="w-2 h-2 rounded-full bg-[#0C831F] gm-typing-dot"
                    style={{ animationDelay: '0.18s' }}
                  />
                  <span
                    className="w-2 h-2 rounded-full bg-[#0C831F] gm-typing-dot"
                    style={{ animationDelay: '0.36s' }}
                  />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Row */}
          <div className="bg-white border-t border-[#E5E7EB] p-2.5 shrink-0">
            {isListeningChat && (
              <div className="text-center text-[11px] font-semibold text-[#9A6B00] bg-[#FFF8E1] border border-[#F8CB46]/70 rounded-lg py-1 mb-2">
                {copy.listening}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isListeningChat) stopListening();
                  else void startSpeechRecognition('chat');
                }}
                aria-label={isListeningChat ? 'Stop voice input' : 'Speak message'}
                title={isListeningChat ? 'Stop listening' : 'Speak message'}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
                  isListeningChat
                    ? 'bg-[#F8CB46] text-[#111111] gm-voice-listening'
                    : 'bg-[#FFF8E1] text-[#111111] hover:bg-[#F8CB46]/60 border border-[#F8CB46]/60'
                }`}
              >
                {isListeningChat ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && input.trim() && !isProcessing) {
                    void sendToAssistant(input, 'chat');
                  }
                }}
                placeholder={copy.placeholder}
                className="flex-1 min-w-0 h-9 bg-[#F5F5F5] border border-[#E5E7EB] focus:border-[#0C831F] rounded-full px-3.5 text-[12.5px] text-[#1F1F1F] outline-none"
              />

              <button
                type="button"
                onClick={() => void sendToAssistant(input, 'chat')}
                disabled={!input.trim() || isProcessing}
                aria-label="Send message"
                className="w-9 h-9 rounded-full bg-[#102418] hover:bg-[#0C831F] disabled:bg-[#D4D4D4] text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* EXACT TWO SIDE-BY-SIDE CIRCULAR FLOATING BUTTONS          */}
      {/* Left: Yellow/Gold Voice Mic | Right: Dark Green/Black Chat*/}
      {/* ========================================================= */}
      <div className="pointer-events-auto flex items-center gap-3">
        {/* Button 1 – Voice Assistant (LEFT: Yellow/Golden Circle, Black Mic) */}
        <button
          type="button"
          onClick={handleVoiceFabClick}
          title="Voice Assistant"
          aria-label={voiceState === 'listening' ? 'Stop Voice Assistant' : 'Open Voice Assistant'}
          className={`w-13 h-13 md:w-14 md:h-14 rounded-full bg-[#F8CB46] hover:bg-[#EAB92C] text-[#111111] shadow-[0_6px_18px_rgba(0,0,0,0.22)] flex items-center justify-center transition-all duration-150 hover:scale-105 active:scale-95 ${
            isVoiceActuallyListening ? 'gm-voice-listening' : ''
          }`}
        >
          {voiceState === 'listening' ? (
            <AudioLines className="w-6 h-6 text-[#111111] stroke-[2.2]" />
          ) : voiceState === 'processing' ? (
            <Loader2 className="w-6 h-6 text-[#111111] animate-spin" />
          ) : (
            <Mic className="w-6 h-6 text-[#111111] stroke-[2.2]" />
          )}
        </button>

        {/* Button 2 – Chat Assistant (RIGHT: Dark Green/Black Circle, White Chat Bubble) */}
        <button
          type="button"
          onClick={handleChatFabClick}
          title="Grama Mart Chat Assistant"
          aria-label="Open Chat Assistant"
          className="w-13 h-13 md:w-14 md:h-14 rounded-full bg-[#102418] hover:bg-[#0B331C] text-white shadow-[0_6px_20px_rgba(0,0,0,0.28)] flex items-center justify-center transition-all duration-150 hover:scale-105 active:scale-95"
        >
          {panelMode === 'chat' && !chatMinimized ? (
            <X className="w-6 h-6 text-white stroke-[2.2]" />
          ) : (
            <MessageCircle className="w-6 h-6 text-white stroke-[2.1]" />
          )}
        </button>
      </div>
    </div>
  );
}
