/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Plus, 
  Mic, 
  MicOff, 
  Sun, 
  Moon, 
  TrendingDown, 
  Wallet, 
  History, 
  Utensils, 
  Car, 
  ShoppingBag, 
  Home, 
  Smartphone, 
  Coffee,
  Trash2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
  HeartPulse,
  GraduationCap,
  Gamepad2,
  Gift,
  Zap,
  Heart,
  Plane,
  Dumbbell
} from 'lucide-react';

// Initialize Gemini
const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

// Types
interface Expense {
  id: string;
  amount: number;
  category: string;
  note: string;
  date: number;
}

interface CategoryTemplate {
  id: string;
  name: string;
  icon: React.ReactNode;
  color: string;
}

const CATEGORIES: CategoryTemplate[] = [
  { id: 'food', name: 'Oziq-ovqat', icon: <Utensils className="w-5 h-5" />, color: 'bg-orange-500' },
  { id: 'transport', name: 'Transport', icon: <Car className="w-5 h-5" />, color: 'bg-blue-500' },
  { id: 'shopping', name: 'Xaridlar', icon: <ShoppingBag className="w-5 h-5" />, color: 'bg-purple-500' },
  { id: 'home', name: 'Uy', icon: <Home className="w-5 h-5" />, color: 'bg-indigo-500' },
  { id: 'tech', name: 'Texnika', icon: <Smartphone className="w-5 h-5" />, color: 'bg-slate-700' },
  { id: 'coffee', name: 'Kafe', icon: <Coffee className="w-5 h-5" />, color: 'bg-amber-700' },
  { id: 'health', name: 'Salomatlik', icon: <HeartPulse className="w-5 h-5" />, color: 'bg-red-500' },
  { id: 'edu', name: 'Ta\'lim', icon: <GraduationCap className="w-5 h-5" />, color: 'bg-cyan-600' },
  { id: 'fun', name: 'O\'yin-kulgi', icon: <Gamepad2 className="w-5 h-5" />, color: 'bg-pink-500' },
  { id: 'gift', name: 'Sovg\'alar', icon: <Gift className="w-5 h-5" />, color: 'bg-rose-400' },
  { id: 'bills', name: 'Kommunal', icon: <Zap className="w-5 h-5" />, color: 'bg-yellow-500' },
  { id: 'charity', name: 'Ehson', icon: <Heart className="w-5 h-5" />, color: 'bg-emerald-400' },
  { id: 'travel', name: 'Sayohat', icon: <Plane className="w-5 h-5" />, color: 'bg-sky-500' },
  { id: 'sport', name: 'Sport', icon: <Dumbbell className="w-5 h-5" />, color: 'bg-lime-600' },
];

const THEMES = [
  { id: 'default', name: 'Standart', type: 'color', bg: 'bg-slate-50', darkBg: 'bg-slate-950' },
  { id: 'emerald', name: 'Zumrad', type: 'color', bg: 'bg-emerald-50', darkBg: 'bg-emerald-950' },
  { id: 'blue', name: 'Moviy', type: 'color', bg: 'bg-blue-50', darkBg: 'bg-blue-950' },
  { id: 'rose', name: 'Atirgul', type: 'color', bg: 'bg-rose-50', darkBg: 'bg-rose-950' },
  { id: 'amber', name: 'Qahrabo', type: 'color', bg: 'bg-amber-50', darkBg: 'bg-amber-950' },
  { id: 'slate', name: 'Kulrang', type: 'color', bg: 'bg-slate-100', darkBg: 'bg-slate-900' },
  { id: 'cyber', name: 'Kiber', type: 'color', bg: 'bg-zinc-100', darkBg: 'bg-zinc-900' },
];

export default function App() {
  // State
  const [isDark, setIsDark] = useState(false);
  const [currentTheme, setCurrentTheme] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved || 'default';
  });
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [balance, setBalance] = useState<number>(() => {
    const saved = localStorage.getItem('balance');
    return saved ? parseFloat(saved) : 0;
  });
  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem('expenses');
    return saved ? JSON.parse(saved) : [];
  });
  const [usageStats, setUsageStats] = useState<Record<string, number>>(() => {
    const saved = localStorage.getItem('usageStats');
    return saved ? JSON.parse(saved) : {};
  });

  // Form State
  const [amountInput, setAmountInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('food');
  const [isListening, setIsListening] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showBalanceInput, setShowBalanceInput] = useState(false);
  const [newBalance, setNewBalance] = useState('');

  const formatInputNumber = (val: string) => {
    const digits = val.replace(/\D/g, '');
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };

  const parseInputNumber = (val: string) => {
    return parseFloat(val.replace(/\s/g, '')) || 0;
  };

  const adjustAmount = (delta: number) => {
    const current = parseInputNumber(amountInput);
    const next = Math.max(0, current + delta);
    setAmountInput(formatInputNumber(next.toString()));
  };

  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);

  const themeData = THEMES.find(t => t.id === currentTheme) || THEMES[0];

  // Persist Data
  useEffect(() => {
    localStorage.setItem('balance', balance.toString());
    localStorage.setItem('expenses', JSON.stringify(expenses));
    localStorage.setItem('usageStats', JSON.stringify(usageStats));
    localStorage.setItem('theme', currentTheme);
  }, [balance, expenses, usageStats, currentTheme]);

  // Sorted Categories based on usage
  const sortedCategories = useMemo(() => {
    return [...CATEGORIES].sort((a, b) => (usageStats[b.id] || 0) - (usageStats[a.id] || 0));
  }, [usageStats]);

  const totalSpent = useMemo(() => {
    return expenses.reduce((sum, exp) => sum + exp.amount, 0);
  }, [expenses]);

  const addExpense = (amount: number, category: string) => {
    if (!amount || amount <= 0) return;

    const newExpense: Expense = {
      id: Date.now().toString(),
      amount,
      category,
      note: CATEGORIES.find(c => c.id === category)?.name || 'Xarajat',
      date: Date.now(),
    };

    setExpenses(prev => [newExpense, ...prev]);
    setBalance(prev => prev - amount);
    setUsageStats(prev => ({
      ...prev,
      [category]: (prev[category] || 0) + 1
    }));

    // Reset form
    setAmountInput('');
  };

  // AI Parsing Logic
  const parseWithAI = async (transcript: string) => {
    setIsProcessing(true);
    try {
      const response = await genAI.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Transcriptdan xarajat ma'lumotlarini ajratib ol: "${transcript}". 
        Javobni faqat JSON formatida ber: { "amount": number, "category": "food" | "transport" | "shopping" | "home" | "tech" | "coffee", "note": string }.
        Agar kategoriya aniq bo'lmasa, eng yaqinini tanla.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              amount: { type: Type.NUMBER },
              category: { type: Type.STRING, enum: CATEGORIES.map(c => c.id) },
              note: { type: Type.STRING }
            },
            required: ["amount", "category", "note"]
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      if (result.amount && result.amount > 0) {
        // Automatically add to history
        addExpense(result.amount, result.category || 'food');
      }
    } catch (error) {
      console.error("AI Parsing error:", error);
      const numbers = transcript.match(/\d+/g);
      if (numbers) {
        addExpense(parseFloat(numbers[0]), 'food');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // Voice Recognition Setup
  const startListening = () => {
    if (isListeningRef.current) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Sizning brauzeringiz ovozli kiritishni qo'llab-quvvatlamaydi.");
      return;
    }

    if (!recognitionRef.current) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.lang = 'uz-UZ';
      recognitionRef.current.interimResults = false;
      recognitionRef.current.continuous = false;

      recognitionRef.current.onstart = () => {
        setIsListening(true);
        isListeningRef.current = true;
      };
      
      recognitionRef.current.onend = () => {
        setIsListening(false);
        isListeningRef.current = false;
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
        isListeningRef.current = false;
      };

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[event.results.length - 1][0].transcript;
        parseWithAI(transcript);
      };
    }

    try {
      recognitionRef.current.start();
      isListeningRef.current = true;
      setIsListening(true);
    } catch (e: any) {
      if (e.name === 'InvalidStateError' || (e.message && e.message.includes('already started'))) {
        isListeningRef.current = true;
        setIsListening(true);
      } else {
        console.error("Recognition start error:", e);
        isListeningRef.current = false;
        setIsListening(false);
      }
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListeningRef.current) {
      recognitionRef.current.stop();
    }
  };

  const deleteExpense = (id: string) => {
    const expense = expenses.find(e => e.id === id);
    if (expense) {
      setBalance(prev => prev + expense.amount);
      setExpenses(expenses.filter(e => e.id !== id));
    }
  };

  const handleUpdateBalance = () => {
    const val = parseInputNumber(newBalance);
    if (val >= 0) {
      setBalance(val);
      setShowBalanceInput(false);
      setNewBalance('');
    }
  };

  return (
    <div 
      className={`min-h-screen transition-all duration-500 flex flex-col relative ${isDark ? themeData.darkBg + ' text-white' : themeData.bg + ' text-slate-900'}`}
    >
      {/* Header */}
      <header className="fixed top-0 w-full z-50 px-4 py-3 flex justify-between items-center bg-transparent border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Wallet className="text-white w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-bold tracking-tight">Mening Xarajatlarim</h1>
            <div className="flex items-center gap-1">
              <div className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-red-500'}`} />
              <span className="text-[8px] font-bold uppercase tracking-widest opacity-60">
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setShowThemePicker(true)}
            className={`p-2 rounded-xl transition-all ${isDark ? 'bg-slate-800 text-emerald-400' : 'bg-white text-slate-600 shadow-sm'}`}
          >
            <Smartphone className="w-4 h-4" />
          </button>
          <button 
            onClick={() => setIsDark(!isDark)}
            className={`p-2 rounded-xl transition-all ${isDark ? 'bg-slate-800 text-yellow-400' : 'bg-white text-slate-600 shadow-sm'}`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content Area - Scrollable */}
      <main className="flex-1 max-w-4xl w-full mx-auto pt-16 pb-72 px-4 flex flex-col gap-6 overflow-y-auto no-scrollbar">
        {/* Compact Balance Card */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-6 rounded-[2.5rem] shadow-xl relative overflow-hidden shrink-0 border border-white/20 ${isDark ? 'bg-emerald-700' : 'bg-emerald-500'} text-white`}
        >
          <div className="flex justify-between items-center relative z-10">
            <div>
              <p className="text-[10px] text-emerald-100 font-bold uppercase tracking-widest mb-1">Mening balansim</p>
              <h2 className="text-2xl font-black">
                {balance.toLocaleString()} <span className="text-xs font-normal opacity-80">UZS</span>
              </h2>
            </div>
            <button 
              onClick={() => setShowBalanceInput(!showBalanceInput)}
              className="bg-white/20 hover:bg-white/30 p-3 rounded-2xl transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <AnimatePresence>
            {showBalanceInput && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-4 overflow-hidden relative z-10"
              >
                <div className="flex gap-2">
                  <input 
                    type="text"
                    value={newBalance}
                    onChange={(e) => setNewBalance(formatInputNumber(e.target.value))}
                    placeholder="Yangi balans..."
                    className="flex-1 bg-white/20 border border-white/30 rounded-2xl px-4 py-2.5 text-sm text-white placeholder:text-white/50 focus:outline-none"
                  />
                  <button 
                    onClick={handleUpdateBalance}
                    className="bg-white text-emerald-600 px-5 py-2.5 rounded-2xl font-bold text-sm hover:bg-emerald-50 transition-colors"
                  >
                    OK
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* History List - Natural Flow */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between px-2">
            <h3 className="font-bold text-xs text-slate-400 uppercase tracking-widest">Xarajatlar tarixi</h3>
            {expenses.length > 0 && (
              <button 
                onClick={() => {
                  if(confirm("Barcha xarajatlarni o'chirib tashlamoqchimisiz?")) {
                    setExpenses([]);
                  }
                }}
                className="text-[10px] font-bold text-red-500 uppercase tracking-widest hover:underline"
              >
                Hammasini tozalash
              </button>
            )}
          </div>

          <div className="space-y-3">
            <AnimatePresence mode="popLayout">
              {expenses.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`p-16 text-center rounded-[2.5rem] border-2 border-dashed ${isDark ? 'border-slate-800 text-slate-700' : 'border-slate-200 text-slate-400'}`}
                >
                  <p className="text-sm font-medium italic">Hozircha xarajatlar yo'q</p>
                </motion.div>
              ) : (
                expenses.map((exp) => {
                  const category = CATEGORIES.find(c => c.id === exp.category);
                  const dateObj = new Date(exp.date);
                  const dateStr = dateObj.toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric' });
                  const timeStr = dateObj.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
                  
                  return (
                    <motion.div 
                      key={exp.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`p-5 rounded-[2rem] flex items-center justify-between group transition-all border-2 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg ${category?.color || 'bg-slate-500'}`}>
                          {category?.icon || <Plus className="w-6 h-6" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-lg ${isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                              {dateStr}
                            </span>
                            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-lg ${isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                              {timeStr}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-base font-black text-red-500">-{exp.amount.toLocaleString()}</p>
                          <p className="text-[10px] font-bold opacity-40 uppercase tracking-widest">UZS</p>
                        </div>
                        <button 
                          onClick={() => deleteExpense(exp.id)}
                          className={`p-2.5 rounded-xl transition-all ${isDark ? 'hover:bg-red-500/20 text-slate-700 hover:text-red-500' : 'hover:bg-red-50 text-slate-200 hover:text-red-500'}`}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Theme Picker Modal */}
      <AnimatePresence>
        {showThemePicker && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowThemePicker(false)}
              className="absolute inset-0 bg-black/60"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className={`relative w-full max-w-md p-6 rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl border border-white/10 ${isDark ? 'bg-slate-900' : 'bg-white'}`}
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-black">Mavzular</h3>
                <button onClick={() => setShowThemePicker(false)} className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                  <Plus className="w-6 h-6 rotate-45" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3 max-h-[60vh] overflow-y-auto pr-2 no-scrollbar">
                {THEMES.map(t => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setCurrentTheme(t.id);
                      setShowThemePicker(false);
                    }}
                    className={`flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all ${
                      currentTheme === t.id ? 'border-emerald-500 bg-emerald-500/10' : 'border-transparent bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <div 
                      className={`w-10 h-10 rounded-full shadow-inner border border-white/20 overflow-hidden flex items-center justify-center ${isDark ? t.darkBg : t.bg}`}
                    >
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-tight">{t.name}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className={`fixed bottom-0 w-full p-4 pb-10 z-50 border-t transition-all duration-500 ${isDark ? 'bg-slate-900 border-white/10' : 'bg-white border-slate-200 shadow-[0_-20px_50px_rgba(0,0,0,0.1)]'}`}>
        <div className={`max-w-md mx-auto p-6 rounded-[3rem] space-y-5 shadow-2xl border ${isDark ? 'bg-slate-800 border-white/5' : 'bg-slate-50 border-slate-200'}`}>
          {/* Quick Categories - Circular & Scrollable */}
          <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar scroll-smooth snap-x">
            {sortedCategories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className="flex flex-col items-center gap-2 shrink-0 snap-center"
              >
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300 border ${
                  selectedCategory === cat.id 
                    ? 'bg-emerald-500 border-emerald-400 text-white shadow-lg shadow-emerald-500/40 scale-110' 
                    : isDark 
                      ? 'bg-slate-900 border-white/10 text-slate-400' 
                      : 'bg-white border-slate-200 text-slate-500 shadow-sm'
                }`}>
                  <span className="scale-[0.8]">{cat.icon}</span>
                </div>
                <span className={`text-[8px] font-bold uppercase tracking-widest transition-colors ${
                  selectedCategory === cat.id ? 'text-emerald-500' : isDark ? 'text-slate-500' : 'text-slate-400'
                }`}>
                  {cat.name}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4">
          <div className="space-y-4">
            {/* Main Amount Input */}
            <div className="relative">
              <input 
                type="text" 
                value={amountInput}
                onChange={(e) => setAmountInput(formatInputNumber(e.target.value))}
                placeholder="Summani kiriting..."
                className={`w-full px-8 py-6 rounded-[2.5rem] font-black text-2xl focus:outline-none focus:ring-4 focus:ring-emerald-500/20 transition-all border-2 ${
                  isDark ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-800' : 'bg-white border-slate-100 text-slate-900 placeholder:text-slate-200'
                }`}
              />
              <button 
                onClick={() => addExpense(parseInputNumber(amountInput), selectedCategory)}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-14 h-14 bg-emerald-500 text-white rounded-full flex items-center justify-center hover:bg-emerald-600 shadow-xl shadow-emerald-500/40 active:scale-90 transition-all"
              >
                <Plus className="w-8 h-8" />
              </button>
            </div>

            {/* Voice and Quick Adjustment Row */}
            <div className="flex gap-3 items-center">
              <div className="flex-1 flex gap-2">
                {[5000, 10000, 50000].map(val => (
                  <button 
                    key={val}
                    onClick={() => adjustAmount(val)}
                    className={`flex-1 py-3 rounded-2xl text-[10px] font-black border-2 transition-all active:scale-95 ${isDark ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' : 'bg-emerald-50 border-emerald-100 text-emerald-600'}`}
                  >
                    +{val >= 1000 ? val/1000 + 'K' : val}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isProcessing && <Loader2 className="w-4 h-4 text-emerald-500 animate-spin" />}
                <button 
                  onPointerDown={startListening}
                  onPointerUp={stopListening}
                  onPointerLeave={stopListening}
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                    isListening 
                      ? 'bg-red-500 text-white scale-110 animate-pulse' 
                      : isDark 
                        ? 'bg-slate-800 text-emerald-400 border-2 border-slate-700' 
                        : 'bg-white text-emerald-500 border-2 border-slate-100 shadow-sm'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
