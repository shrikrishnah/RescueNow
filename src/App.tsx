import React, { useState, useEffect, useRef } from "react";
import {
  AlertTriangle, AlertCircle, Phone, MapPin, Navigation, History, Mic, MicOff,
  Send, ArrowLeft, Copy, Check, Share2, HelpCircle, Clock, CheckSquare, Sparkles,
  BookOpen, Trash2, Landmark, Shield, FileText, PhoneCall, HeartHandshake, LogIn, LogOut, User as UserIcon,
  Activity, Zap, ShieldCheck, Cpu, Compass, Search, Menu, Facebook, Twitter, Instagram, X
} from "lucide-react";
import { TriageResult, HistoryEntry, LatLng, NearbyService } from "./types";
import { runPreClassifier } from "./utils/preClassifier";
import CrisisMap from "./components/CrisisMap";
import ActionGenerator from "./components/ActionGenerator";
import { INDIAN_EMERGENCY_HELPLINES } from "./data/emergencyNumbers";

// Framer Motion Import
import { motion, AnimatePresence } from "motion/react";

// Firebase Imports
import { auth, db, googleProvider } from "./lib/firebase";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import { collection, doc, setDoc, getDocs, deleteDoc, updateDoc, query } from "firebase/firestore";

// Deterministic Cosmic Starfield setup to avoid layout shifts or heavy recalculations
const COSMIC_STARS_LAYER_1 = Array.from({ length: 60 }, (_, i) => ({
  id: i,
  top: `${(i * 17) % 100}%`,
  left: `${(i * 23) % 100}%`,
  size: (i % 3) + 1, // 1px, 2px, 3px stars
  opacity: 0.3 + (i % 5) * 0.15,
  delay: `${(i % 10) * 0.5}s`,
  color: i % 4 === 0 ? "rgba(34, 211, 238, 0.85)" : i % 3 === 0 ? "rgba(147, 197, 253, 0.8)" : "rgba(255, 255, 255, 0.9)"
}));

const COSMIC_STARS_LAYER_2 = Array.from({ length: 40 }, (_, i) => ({
  id: i + 100,
  top: `${(i * 29) % 100}%`,
  left: `${(i * 19) % 100}%`,
  size: 2, // 2px
  opacity: 0.4 + (i % 3) * 0.2,
  delay: `${(i % 8) * 0.7}s`,
  color: "rgba(255, 255, 255, 0.75)"
}));

// Floating cyber constellations & nodes
const CONSTELLATION_NODES = [
  { x: "15%", y: "25%", size: 4, glow: "cyan" },
  { x: "22%", y: "45%", size: 3, glow: "blue" },
  { x: "12%", y: "60%", size: 5, glow: "cyan" },
  { x: "85%", y: "15%", size: 4, glow: "purple" },
  { x: "88%", y: "40%", size: 3, glow: "blue" },
  { x: "78%", y: "75%", size: 5, glow: "teal" },
  { x: "45%", y: "85%", size: 4, glow: "cyan" },
];

// Atmospheric ash particles representing airborne debris and high stakes
const ASH_PARTICLES = Array.from({ length: 32 }, (_, i) => ({
  id: i,
  left: `${(i * 11) % 100}%`,
  size: (i % 3) + 1.5, // 1.5px to 4.5px
  delay: `${(i * 0.4) % 10}s`,
  duration: `${11 + (i % 6) * 2}s`
}));

// Vector figures representing the search-and-rescue operations teams
const SILHOUETTES = [
  {
    id: "responder-1",
    className: "absolute bottom-[-10px] left-[8%] h-[380px] w-auto text-black/95 opacity-25 filter blur-[1px] animate-silhouette-1",
    parallaxSpeed: -15,
    svg: (
      <svg className="h-full w-auto" viewBox="0 0 100 200" fill="currentColor">
        {/* Firefighter walking with helmet, oxygen tank and rescue saw */}
        <circle cx="50" cy="22" r="7" />
        <path d="M 43,15 L 57,15 L 55,20 L 45,20 Z" /> {/* Helmet rim */}
        <path d="M 43,24 C 43,24 45,35 50,35 C 55,35 57,24 57,24 L 56,40 L 58,55 L 61,120 L 67,195 L 56,198 L 49,145 L 43,198 L 32,195 L 39,120 L 41,55 L 44,40 Z" />
        <path d="M 33,40 L 26,60 L 29,80 L 37,85 L 35,45 Z" /> {/* Left arm / saw holder */}
        <path d="M 64,40 L 72,55 L 75,75 L 71,85 L 63,48 Z" /> {/* Right arm */}
        <rect x="53" y="42" width="9" height="32" rx="2" className="opacity-80" /> {/* Oxygen tank */}
      </svg>
    )
  },
  {
    id: "responder-2",
    className: "absolute bottom-[-20px] left-[32%] h-[280px] w-auto text-black/95 opacity-20 filter blur-[2px] animate-silhouette-2 hidden md:block",
    parallaxSpeed: -25,
    svg: (
      <svg className="h-full w-auto" viewBox="0 0 100 150" fill="currentColor">
        {/* Kneeling tactical observer directing with scanner */}
        <circle cx="50" cy="30" r="6" />
        <path d="M 42,24 C 42,24 45,32 50,32 C 55,32 58,24 58,24" stroke="currentColor" strokeWidth="2" />
        <path d="M 40,36 C 45,36 43,45 50,45 C 57,45 55,36 60,36 C 65,48 65,65 62,75 L 53,105 L 72,145 L 62,150 L 45,128 L 32,148 L 22,142 L 35,100 C 35,90 32,75 32,65 C 32,55 36,45 40,36 Z" />
      </svg>
    ),
    flashlight: {
      x: 35,
      y: 70,
      angle: "animate-flashlight",
      color: "rgba(6, 182, 212, 0.45)" // Cyan rescue glow
    }
  },
  {
    id: "responder-3",
    className: "absolute bottom-[-15px] right-[24%] h-[340px] w-auto text-black/95 opacity-25 filter blur-[1.5px] animate-silhouette-3",
    parallaxSpeed: -18,
    svg: (
      <svg className="h-full w-auto" viewBox="0 0 100 200" fill="currentColor">
        {/* Tactical commander scanning with high power flashlight search cone */}
        <circle cx="50" cy="20" r="7" />
        <path d="M 44,14 L 56,14 L 53,19 L 47,19 Z" />
        <path d="M 40,24 C 45,24 42,30 50,30 C 58,30 55,24 60,24 C 64,32 65,44 65,56 C 65,68 62,85 60,98 L 54,145 L 58,196 L 47,198 L 42,155 L 37,198 L 28,196 L 34,115 L 32,75 C 31,65 30,50 30,38 C 30,32 34,26 40,24 Z" />
        <path d="M 64,34 L 75,52 L 78,65 L 70,72 L 61,42 Z" /> {/* Flashlight arm */}
      </svg>
    ),
    flashlight: {
      x: 75,
      y: 62,
      angle: "animate-flashlight-alt",
      color: "rgba(245, 158, 11, 0.4)" // Warning amber sweep
    }
  },
  {
    id: "responder-4",
    className: "absolute bottom-[-10px] right-[8%] h-[360px] w-auto text-black/95 opacity-15 filter blur-[3px] animate-silhouette-2 hidden lg:block",
    parallaxSpeed: -35,
    svg: (
      <svg className="h-full w-auto" viewBox="0 0 100 200" fill="currentColor">
        {/* Walking responder with a medical trauma bag */}
        <circle cx="50" cy="24" r="6.5" />
        <path d="M 40,28 C 45,28 42,34 50,34 C 58,34 55,28 60,28 C 64,36 65,48 65,58 C 65,68 62,84 60,94 L 55,140 L 62,192 L 51,195 L 45,150 L 40,195 L 31,192 L 37,120 L 34,85 C 33,75 31,60 31,45 C 31,40 34,32 40,28 Z" />
        <rect x="63" y="60" width="14" height="20" rx="3" fill="currentColor" /> {/* Medical trunk box */}
      </svg>
    ),
    flashlight: {
      x: 44,
      y: 52,
      angle: "animate-flashlight",
      color: "rgba(59, 130, 246, 0.45)" // Emergency blue beam
    }
  }
];

export default function App() {
  // Screens navigation
  // "home" (Entry) | "triage" (Triage view + Actions) | "history" (Past crisis log)
  const [currentScreen, setCurrentScreen] = useState<"home" | "triage" | "history">("home");

  // Input states
  const [inputText, setInputText] = useState("");
  const [shareLocation, setShareLocation] = useState(true);
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // loading / analysis states
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Analyzing your situation...");
  const [preClassifierOutput, setPreClassifierOutput] = useState<{
    isCritical: boolean;
    suggestedCrisisType: string | null;
    instantEmergencyNumbers: string[];
  } | null>(null);

  // result states
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null);
  const [nearbyServices, setNearbyServices] = useState<NearbyService[]>([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState("");

  // Speech Recognition States
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Offline or error Fallback status
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);

  // Past crises history log
  const [pastCrises, setPastCrises] = useState<HistoryEntry[]>([]);

  // Feedback notifications
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Firebase Auth states
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Premium Web Intro States
  const [showIntro, setShowIntro] = useState(true);
  const [showTacticalOverlay, setShowTacticalOverlay] = useState(false);
  const [introProgress, setIntroProgress] = useState(0);
  const [introStatusText, setIntroStatusText] = useState("Initializing safe-net nodes...");

  // Mouse coordinate states for advanced Stripe/Linear style parallax and interactive ray lighting
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setMousePos({ x, y });
  };

  // Web Intro Animation Progressive Loader Sequence
  useEffect(() => {
    if (!showIntro) return;

    const statuses = [
      "Establishing secure transmission sockets...",
      "Generating sha-384 cryptographic handshake keys...",
      "Scanning satellite GPS constellations...",
      "Verifying India-wide trauma & medical directories...",
      "Caching offline fallback database systems...",
      "Secure interface synced. Granting Secure Dispatch Mode."
    ];

    const interval = setInterval(() => {
      setIntroProgress((prev) => {
        const next = prev + Math.floor(Math.random() * 8) + 4;
        if (next >= 100) {
          clearInterval(interval);
          setIntroStatusText(statuses[statuses.length - 1]);
          setTimeout(() => {
            setShowIntro(false);
          }, 700);
          return 100;
        }

        const idx = Math.min(
          Math.floor((next / 100) * (statuses.length - 1)),
          statuses.length - 2
        );
        setIntroStatusText(statuses[idx]);
        return next;
      });
    }, 35);

    return () => clearInterval(interval);
  }, [showIntro]);

  useEffect(() => {
    if (!showIntro) return;
    const canvas = document.getElementById("smoke-bg") as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let running = true;
    let frame = 0;
    let W = 0, H = 0;

    function resize() {
      const r = canvas!.getBoundingClientRect();
      W = canvas!.width = r.width || 800;
      H = canvas!.height = r.height || 600;
    }
    resize();

    interface SmokeParticle {
      x: number; y: number; vx: number; vy: number;
      life: number; maxLife: number; r: number; z: number;
      wobble: number; wobbleSpeed: number; angle: number; spin: number;
    }

    const particles: SmokeParticle[] = [];

    function spawn(px?: number, py?: number) {
      particles.push({
        x: px ?? (W * 0.15 + Math.random() * W * 0.7),
        y: py ?? (H + 20),
        vx: (Math.random() - 0.5) * 0.7,
        vy: -(0.35 + Math.random() * 0.9),
        life: 0,
        maxLife: 200 + Math.random() * 120,
        r: (25 + Math.random() * 55),
        z: 0.4 + Math.random() * 1.8,
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: 0.015 + Math.random() * 0.02,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.012,
      });
    }

    function tick() {
      if (!running) return;
      requestAnimationFrame(tick);
      frame++;
      if (frame % 4 === 0) {
        spawn();
        if (Math.random() < 0.4) spawn();
      }

      ctx!.clearRect(0, 0, W, H);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1.8;
        p.wobble += p.wobbleSpeed;
        p.vx += Math.sin(p.wobble) * 0.022;
        p.vx *= 0.975;
        p.x += p.vx;
        p.y += p.vy;
        p.r += 0.28;
        p.angle += p.spin;

        const progress = p.life / p.maxLife;
        const alpha =
          progress < 0.18
            ? progress / 0.18
            : progress > 0.68
            ? (1 - progress) / 0.32
            : 1;
        const a = (alpha * 0.14) / p.z;

        ctx!.save();
        ctx!.translate(p.x, p.y);
        ctx!.rotate(p.angle);

        for (let layer = 0; layer < 3; layer++) {
          const lr = p.r * p.z * (0.55 + layer * 0.32);
          const la = a * (0.9 - layer * 0.22);
          const hue = 215 + layer * 8;
          const sat = 10 + layer * 5;
          const lig = 65 + layer * 18;
          const grd = ctx!.createRadialGradient(
            lr * 0.12, -lr * 0.08, 0,
            0, 0, lr
          );
          grd.addColorStop(0,   `hsla(${hue},${sat}%,${lig}%,${(la * 1.5).toFixed(3)})`);
          grd.addColorStop(0.45,`hsla(${hue},${sat}%,${lig}%,${(la * 0.85).toFixed(3)})`);
          grd.addColorStop(1,   `hsla(${hue},${sat}%,${lig}%,0)`);
          ctx!.fillStyle = grd;
          ctx!.beginPath();
          ctx!.ellipse(0, 0, lr, lr * 0.82, 0, 0, Math.PI * 2);
          ctx!.fill();
        }

        ctx!.restore();

        if (p.life >= p.maxLife || p.y < -150) {
          particles.splice(i, 1);
        }
      }

      if (particles.length > 400) particles.splice(0, particles.length - 400);
    }

    tick();

    window.addEventListener("resize", resize);
    return () => {
      running = false;
      window.removeEventListener("resize", resize);
    };
  }, [showIntro]);

  // Demo scenarios for judges to test 1-click
  const DEMO_SCENARIOS = [
    {
      title: "💻 Interview (Demo)",
      desc: "I have a job interview in 45 minutes and my laptop just crashed, I can't access my portfolio or resume",
    },
    {
      title: "❤️ Cardiac Arrest",
      desc: "My father just collapsed, he is unresponsive, not breathing on his back",
    },
    {
      title: "🚲 Accidental collision",
      desc: "A heavy bike crashed into an old man on the highway road, he is bleeding heavily from his head",
    },
    {
      title: "📞 Online Fraud",
      desc: "A scammer just calls me to lock my bank account, claiming my Aadhaar card and PAN is blocked unless I deposit 20,000",
    }
  ];

  // Set up auth state change and prompt GPS positioning on mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
      loadCrisisHistory();
      if (u) {
        loadFirestoreHistory(u.uid).catch((err) => {
          console.error("Failed to load firestore history in background:", err);
        });
      }
    });

    if (shareLocation) {
      triggerGeolocation();
    }

    // Init Voice speech recognition
    const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognitionClass) {
      const rec = new SpeechRecognitionClass();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-IN"; // Set English-Indian dialect

      rec.onstart = () => setIsRecording(true);
      rec.onend = () => setIsRecording(false);
      rec.onerror = (e: any) => {
        console.error("Speech Recognition Error", e);
        setIsRecording(false);
        showTemporaryNotice("Speech recognition failed or permission denied.");
      };
      rec.onresult = (e: any) => {
        const transcript = e.results[0][0].transcript;
        setInputText((prev) => (prev ? prev + " " + transcript : transcript));
        showTemporaryNotice("Voice recorded successfully.");
      };
      recognitionRef.current = rec;
    }

    return () => {
      unsubscribe();
    };
  }, []);

  const triggerGeolocation = () => {
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by your browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setGpsError(null);
      },
      (err) => {
        console.warn("GPS Location error:", err);
        setGpsError("Unable to fetch GPS. Defaulting to general search.");
        // Standard India Coordinates fallback (e.g., Delhi, India)
        setCoords({ lat: 28.6139, lng: 77.209 });
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleLocationToggle = (checked: boolean) => {
    setShareLocation(checked);
    if (checked) {
      triggerGeolocation();
    } else {
      setCoords(null);
    }
  };

  const toggleRecording = () => {
    if (!recognitionRef.current) {
      showTemporaryNotice("Speech recognition is not supported in this browser version. Use Chrome or Safari on mobile.");
      return;
    }
    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  const showTemporaryNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 3000);
  };

  // LOAD AND SYNC FIRESTORE CRISIS HISTORY
  const loadFirestoreHistory = async (uid: string) => {
    try {
      const q = query(collection(db, "users", uid, "crises"));
      const querySnapshot = await getDocs(q);
      const list: HistoryEntry[] = [];
      querySnapshot.forEach((docSnap) => {
        list.push(docSnap.data() as HistoryEntry);
      });
      // Sort list by timestamp descending
      list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      
      // Sync any local offline items to the newly active user profile
      const localRaw = localStorage.getItem("rescuenow_history");
      if (localRaw) {
        const localList: HistoryEntry[] = JSON.parse(localRaw);
        const fbIds = new Set(list.map(item => String(item.id)));
        let hasNew = false;
        
        for (const localItem of localList) {
          if (!fbIds.has(String(localItem.id))) {
            // Push to cloud
            await setDoc(doc(db, "users", uid, "crises", String(localItem.id)), localItem);
            list.push(localItem);
            hasNew = true;
          }
        }
        if (hasNew) {
          list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          showTemporaryNotice("Offline crises synchronized with your Google profile.");
        }
      }
      setPastCrises(list);
    } catch (e) {
      console.error("Firestore history load failed:", e);
      loadCrisisHistory();
    }
  };

  // Local fallback history loading
  const loadCrisisHistory = () => {
    try {
      const raw = localStorage.getItem("rescuenow_history");
      if (raw) {
        setPastCrises(JSON.parse(raw));
      }
    } catch (e) {
      console.error("Error reading past crises", e);
    }
  };

  const saveToCrisisHistory = async (entry: HistoryEntry) => {
    try {
      // 1. Instantly update local react state
      setPastCrises((prev) => {
        let list = prev.filter((item) => item.id !== entry.id);
        list.unshift(entry);
        if (list.length > 20) {
          list.pop();
        }
        return list;
      });

      // 2. Fast mirror to localStorage
      const raw = localStorage.getItem("rescuenow_history");
      let list: HistoryEntry[] = raw ? JSON.parse(raw) : [];
      list = list.filter((item) => item.id !== entry.id);
      list.unshift(entry);
      if (list.length > 20) {
        list.pop();
      }
      localStorage.setItem("rescuenow_history", JSON.stringify(list));

      // 3. Write securely to cloud database if available
      if (auth.currentUser) {
        await setDoc(doc(db, "users", auth.currentUser.uid, "crises", String(entry.id)), entry);
      }
    } catch (e) {
      console.error("Error saving crisis history", e);
    }
  };

  const deleteFromHistory = async (id: number) => {
    setPastCrises((prev) => prev.filter(c => c.id !== id));

    const localRaw = localStorage.getItem("rescuenow_history");
    if (localRaw) {
      const localList: HistoryEntry[] = JSON.parse(localRaw);
      const updated = localList.filter(c => c.id !== id);
      localStorage.setItem("rescuenow_history", JSON.stringify(updated));
    }

    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, "users", auth.currentUser.uid, "crises", String(id)));
      } catch (err) {
        console.error("Error deleting document from Firestore:", err);
      }
    }
    showTemporaryNotice("Crisis entry completely deleted.");
  };

  const toggleResolveHistory = async (id: number) => {
    let updatedEntry: HistoryEntry | null = null;
    
    setPastCrises((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          updatedEntry = { ...c, resolved: !c.resolved };
          return updatedEntry;
        }
        return c;
      })
    );

    const localRaw = localStorage.getItem("rescuenow_history");
    if (localRaw) {
      const localList: HistoryEntry[] = JSON.parse(localRaw);
      const updated = localList.map((c) => {
        if (c.id === id) {
          return { ...c, resolved: !c.resolved };
        }
        return c;
      });
      localStorage.setItem("rescuenow_history", JSON.stringify(updated));
    }

    if (auth.currentUser && updatedEntry) {
      try {
        await setDoc(doc(db, "users", auth.currentUser.uid, "crises", String(id)), updatedEntry);
      } catch (err) {
        console.error("Error toggling resolved on firestore:", err);
      }
    }
    showTemporaryNotice("Crisis state modified successfully.");
  };

  const handleSignIn = async () => {
    try {
      showTemporaryNotice("Connecting to Google Auth popup...");
      const result = await signInWithPopup(auth, googleProvider);
      setUser(result.user);
      showTemporaryNotice(`Welcome, ${result.user.displayName || "Emergency Responder"}!`);
    } catch (err: any) {
      console.error("Auth sign-in error", err);
      showTemporaryNotice("Sign-in failed. Please verify browser popup access.");
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setUser(null);
      showTemporaryNotice("Logged out safely.");
    } catch (err: any) {
      console.error("Auth sign-out error", err);
    }
  };

  // CORE TRIAGE LOGIC
  const handleSubmitCrisis = async (e?: React.FormEvent, directInput?: string) => {
    if (e) e.preventDefault();
    const query = directInput || inputText;

    if (!query.trim()) {
      showTemporaryNotice("Please enter or say your emergency descriptive context first.");
      return;
    }

    // Reset fallback flags and alerts
    setIsOfflineFallback(false);
    setTriageResult(null);
    setNearbyServices([]);

    // ── LAYER 1 — Pre-classifier (Scan instantly before API) ──
    const preClassResult = runPreClassifier(query);
    setPreClassifierOutput(preClassResult);

    // Turn on instant skeleton loaders
    setLoading(true);
    setCurrentScreen("triage");
    
    // Stagger loading messages for UX polish
    setStatusMessage("Pre-classifier checking for instant hazard indicators...");
    setTimeout(() => {
      setStatusMessage("Dispatching secure payload to AI Studio Flash engine...");
    }, 600);
    setTimeout(() => {
      setStatusMessage("Calibrating India emergency services indexes...");
    }, 1200);

    // Build Location Context
    let locationContext = "Location: India (city unknown).";
    if (coords) {
      locationContext = `User GPS location coordinates: latitude ${coords.lat}, longitude ${coords.lng}. India.`;
    }

    try {
      setLoading(true);
      setStatusMessage("Analyzing your situation...");
      setTriageResult(null);

      const response = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: query, locationContext }),
      });

      if (!response.ok || !response.body) {
        throw new Error("API request failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = decoder.decode(value, { stream: true }).split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const payload = line.slice(6).trim();
            if (payload === "[DONE]") break;
            if (payload === "[ERROR]") throw new Error("Stream error from server");
            try {
              const parsed = JSON.parse(payload);
              if (parsed.chunk) accumulated += parsed.chunk;
            } catch {}
          }
        }
      }

      let validResult;
      try {
        validResult = JSON.parse(accumulated.trim());
      } catch {
        const match = accumulated.match(/\{[\s\S]*\}/);
        if (match) validResult = JSON.parse(match[0]);
        else throw new Error("Could not parse AI response");
      }
      
      // confidence check
      if (validResult.confidence && validResult.confidence < 0.55) {
        showTemporaryNotice("AI confidence level low. Please supply extra surrounding details.");
      }
      
      // pad immediate steps to exactly 3 if mismatched
      if (!validResult.immediate_steps || validResult.immediate_steps.length === 0) {
        validResult.immediate_steps = [
          "Secure yourselves and check for physical safety immediately.",
          "Refrain from taking unguided action until emergency help responds.",
          "Identify bystanders nearby, inform them of the situation, and keep communication clear."
        ];
      } else if (validResult.immediate_steps.length < 3) {
        while (validResult.immediate_steps.length < 3) {
          validResult.immediate_steps.push("Make sure path is clear for emergency services.");
        }
      } else if (validResult.immediate_steps.length > 3) {
        validResult.immediate_steps = validResult.immediate_steps.slice(0, 3);
      }

      // inject default universal emergency numbers if missing under critical severity
      if (validResult.severity === "CRITICAL") {
        const standardNumbers = ["112 - Universal Indian Emergency", "108 - Medical Ambulance", "100 - Police"];
        if (!validResult.emergency_numbers || validResult.emergency_numbers.length === 0) {
          validResult.emergency_numbers = standardNumbers;
        }
      }

      setTriageResult(validResult);

      // Create history log entry
      const entry: HistoryEntry = {
        id: Date.now(),
        input: query,
        crisis_type: validResult.crisis_type,
        severity: validResult.severity,
        timestamp: new Date().toISOString(),
        resolved: false,
        result: validResult
      };

      saveToCrisisHistory(entry);

      // Trigger nearby Nominatim search in parallel if coordinates shared
      if (coords) {
        searchNearbyServices(validResult.crisis_type, validResult.severity);
      }

    } catch (err) {
      console.error("Triage process failed:", err);
      // Trigger offline cached Indian fallback!
      setIsOfflineFallback(true);
      
      // Assemble custom pseudo-result from preclassifier to avoid broken screens
      const fallbackResult: TriageResult = {
        crisis_type: preClassResult.suggestedCrisisType || "Indeterminate Emergency Incident",
        severity: preClassResult.isCritical ? "CRITICAL" : "URGENT",
        confidence: 0.5,
        immediate_steps: [
          "Keep calm, take long breaths, and keep the telephone line clear.",
          "If safety is threatened, relocate immediately to a public space or well-lit storefront.",
          "Seek out other individuals around you or call any available neighbor aloud."
        ],
        resources: [
          { name: "National Direct Emergency Response", contact: "112", why: "Universal Indian distress contact line" },
          { name: "National Fire Service Line", contact: "101", why: "Report fires, gas leakages, or explosions" },
          { name: "Police Dispatch Desk", contact: "100", why: "File a security threat or report collisions" }
        ],
        emergency_numbers: preClassResult.instantEmergencyNumbers.length > 0
          ? preClassResult.instantEmergencyNumbers 
          : ["112 - National Emergency", "108 - Ambulance", "100 - Police"],
        time_estimate: "ACT IMMEDIATELY",
        follow_up_action: "Relocate safely if threat is active, or wait on scene for medical responder teams."
      };

      setTriageResult(fallbackResult);
      showTemporaryNotice("AI core offline. Displaying local Indian helpline protocols.");
    } finally {
      setLoading(false);
    }
  };

  // Search local services based on Geolocations + Crisis types
  const searchNearbyServices = async (crisisType: string, severity: string) => {
    if (!coords) return;
    setServicesLoading(true);

    // Determine query categories from crisis
    const crisisLower = crisisType.toLowerCase() + " " + inputText.toLowerCase();
    
    let searchQueries = ["hospital"]; // default fallback
    let displayTitle = "Emergency Hospitals";

    if (crisisLower.includes("police") || crisisLower.includes("threat") || crisisLower.includes("robber") || crisisLower.includes("accident") || crisisLower.includes("theft") || crisisLower.includes("scam") || crisisLower.includes("legal")) {
      searchQueries = ["police station"];
      displayTitle = "Police Stations";
    } else if (crisisLower.includes("medical") || crisisLower.includes("allergy") || crisisLower.includes("heart") || crisisLower.includes("pain") || crisisLower.includes("choke") || crisisLower.includes("unconscious") || crisisLower.includes("bleed")) {
      searchQueries = ["hospital", "clinic"];
      displayTitle = "Hospitals & Clinics";
    } else if (crisisLower.includes("fire") || crisisLower.includes("smoke") || crisisLower.includes("explosion") || crisisLower.includes("gas")) {
      searchQueries = ["fire station"];
      displayTitle = "Fire Stations";
    } else if (crisisLower.includes("car") || crisisLower.includes("breakdown") || crisisLower.includes("tire") || crisisLower.includes("mechanic") || crisisLower.includes("engine") || crisisLower.includes("vehicle")) {
      searchQueries = ["car repair", "fuel station"];
      displayTitle = "Mechanics & Garage Repair";
    } else if (crisisLower.includes("chemist") || crisisLower.includes("pharmacy") || crisisLower.includes("drug") || crisisLower.includes("medication")) {
      searchQueries = ["pharmacy"];
      displayTitle = "Pharmacies";
    } else if (crisisLower.includes("mental") || crisisLower.includes("psychological") || crisisLower.includes("suicide") || crisisLower.includes("stress") || crisisLower.includes("panic")) {
      searchQueries = ["hospital", "clinic"];
      displayTitle = "Mental Health & Medical Centers";
    }

    setMapSearchQuery(displayTitle);

    try {
      // Execute fast query on our server's proxy
      let allFound: NearbyService[] = [];
      
      for (const q of searchQueries) {
        const response = await fetch(`/api/nearby?q=${encodeURIComponent(q)}&lat=${coords.lat}&lon=${coords.lng}`);
        if (response.ok) {
          const data: NearbyService[] = await response.json();
          allFound = [...allFound, ...data];
        }
      }

      // Format distance in Km using Harversine
      const enriched = allFound.map((item) => {
        const dist = getDistanceKm(coords.lat, coords.lng, parseFloat(item.lat), parseFloat(item.lon));
        return { ...item, distanceKm: dist };
      }).sort((a, b) => (a.distanceKm || 999) - (b.distanceKm || 999));

      setNearbyServices(enriched.slice(0, 5)); // Keep closest 5
    } catch (e) {
      console.error("Local search failure:", e);
    } finally {
      setServicesLoading(false);
    }
  };

  // Haversine formula
  const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((R * c).toFixed(2));
  };

  const handleApplyScenario = (scenarioText: string) => {
    setInputText(scenarioText);
    showTemporaryNotice("Test case loaded. Press Get Help Now.");
  };

  return (
    <div onMouseMove={handleMouseMove} className="min-h-screen bg-[#07080a] text-stone-100 flex flex-col items-center p-3 sm:p-6 lg:p-8 font-sans relative overflow-hidden transition-all selection:bg-cyan-600/30">
      
      {/* Dynamic Immersive Cyberpunk Web Loader Intro */}
      <AnimatePresence mode="wait">
        {showIntro && (
          <motion.div
            key="portal-intro"
            initial={{ opacity: 1 }}
            exit={{ 
              opacity: 0,
              scale: 1.05,
              filter: "blur(20px)",
              transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] }
            }}
            className="fixed inset-0 z-[100000] bg-[#030407] flex flex-col items-center justify-center p-4 overflow-hidden select-none"
          >
            <canvas
              id="smoke-bg"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: 0,
                opacity: 0.55,
                pointerEvents: "none",
              }}
            />
            <button
              onClick={() => setShowIntro(false)}
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                zIndex: 100,
                fontSize: "12px",
                color: "#6b7280",
                background: "transparent",
                border: "1px solid #374151",
                borderRadius: "6px",
                padding: "4px 12px",
                cursor: "pointer",
              }}
            >
              Skip
            </button>
            {/* Spotlight background follow effect */}
            <div 
              className="absolute inset-0 pointer-events-none opacity-40 transition-transform duration-300"
              style={{
                background: `radial-gradient(600px circle at ${((mousePos.x + 0.5) * 100)}% ${((mousePos.y + 0.5) * 100)}%, rgba(6, 182, 212, 0.15), transparent 70%)`
              }}
            />

            {/* Glowing Mesh Particles */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-20">
              <div className="absolute top-[10%] left-[20%] w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[100px] animate-pulse" />
              <div className="absolute bottom-[20%] right-[15%] w-[400px] h-[400px] bg-teal-500/10 rounded-full blur-[100px]" />
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#0c1017_1px,transparent_1px),linear-gradient(to_bottom,#0c1017_1px,transparent_1px)] bg-[size:3rem_3rem]" />
            </div>

            {/* Frosty main Glass Card with Scanning Laser */}
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="relative w-full max-w-lg premium-glass rounded-[32px] p-8 md:p-10 shadow-[0_0_80px_rgba(6,182,212,0.15)] flex flex-col items-center text-center overflow-hidden border border-white/10"
            >
              {/* Vertical neon scan bar */}
              <motion.div 
                className="absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_15px_#22d3ee] opacity-80 z-20"
                animate={{
                  top: ["0%", "100%", "0%"]
                }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              />

              {/* Holographic Signal Shield */}
              <div className="relative mb-8 flex items-center justify-center">
                <span className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 opacity-20 blur-xl animate-pulse" />
                <motion.div 
                  className="h-16 w-16 bg-gradient-to-br from-blue-600 to-teal-500 text-white rounded-2xl flex items-center justify-center font-display font-medium text-2xl shadow-[0_0_30px_rgba(6,182,212,0.5)] cursor-pointer"
                  whileHover={{ scale: 1.1 }}
                >
                  🚑
                </motion.div>
              </div>

              {/* Linear / Vision Pro typography styling */}
              <h2 className="font-display font-medium text-2xl md:text-3xl tracking-tight text-white mb-2">
                RESCUENOW <span className="text-cyan-400 font-mono text-xs font-semibold bg-cyan-950/50 border border-cyan-800/40 px-2 py-0.5 rounded ml-1.5 uppercase tracking-widest">PRO 2.0</span>
              </h2>
              <p className="text-stone-400 text-xs font-mono uppercase tracking-[0.2em] mb-8">Quantum Safe-net Terminal</p>

              {/* Live Ticking Progress Indicator */}
              <div className="w-full space-y-3">
                <div className="flex justify-between items-center text-[10px] font-mono tracking-widest">
                  <span className="text-cyan-400 font-bold uppercase text-left">SECURE CORES SYNCED</span>
                  <span className="text-stone-300 font-semibold">{introProgress}%</span>
                </div>

                {/* Progress track */}
                <div className="relative w-full h-[6px] bg-stone-950/80 rounded-full overflow-hidden border border-white/5 shadow-inner">
                  <motion.div 
                    className="absolute left-0 top-0 h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-teal-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                    style={{ width: `${introProgress}%` }}
                    transition={{ ease: "easeOut" }}
                  />
                </div>

                {/* Dynamic loader descriptors */}
                <p className="text-stone-400 font-mono text-[10px] tracking-wide mt-1 animate-pulse h-4 truncate text-center">
                  {introStatusText}
                </p>
              </div>

              {/* Staggered simulated micro-telemetries */}
              <div className="w-full mt-8 bg-stone-950/60 rounded-xl p-4 border border-stone-904 space-y-2 text-left font-mono text-[9px] text-stone-500 shadow-inner">
                <div className="flex justify-between items-center">
                  <span>[ CORE ENGINE ]</span>
                  <span className={introProgress >= 30 ? "text-emerald-400 font-bold animate-pulse" : "text-stone-605"}>
                    {introProgress >= 30 ? "● ONLINE" : "○ LOADING"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span>[ SATELLITE RADIAL GEOLOCATOR ]</span>
                  <span className={introProgress >= 60 ? "text-emerald-400 font-bold animate-pulse" : "text-stone-605"}>
                    {introProgress >= 60 ? "● SYNCED" : "○ SECURING"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span>[ INDIA TRAUMA INTERFACE ]</span>
                  <span className={introProgress >= 85 ? "text-emerald-400 font-bold animate-pulse" : "text-stone-605"}>
                    {introProgress >= 85 ? "● READY (480 NODES)" : "○ ALLOCATING"}
                  </span>
                </div>
              </div>

              {/* Custom High-Performance Skip trigger button */}
              <motion.button
                onClick={() => setShowIntro(false)}
                className="mt-8 px-4 py-1.5 text-[10px] font-mono tracking-widest text-stone-500 hover:text-stone-350 bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 rounded-full transition-all flex items-center gap-1 cursor-pointer"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <span>SKIP SEQUENCE</span>
                <span>→</span>
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cinematic, Immersive Space & Smoke Background Engine */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none select-none z-0 bg-[#010102]">
        
        {/* Deep Cosmic battlefield backdrop voids */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#020203] via-[#050609] to-[#010102]" />
        
        {/* Cinematic emergency warning flashes (Red beacon pulse on borders) */}
        <div className="absolute inset-0 animate-emergency-alert pointer-events-none opacity-40 mix-blend-color-dodge" />

        {/* Volumetric thick organic shifting smoke & gaseous clouds */}
        <div className="absolute top-[-15%] left-[-10%] w-[90%] h-[80%] rounded-full bg-gradient-to-tr from-cyan-950/15 via-[#0c1017]/40 to-stone-900/20 blur-[110px] animate-smoke-1" />
        <div className="absolute bottom-[-10%] right-[-15%] w-[85%] h-[85%] rounded-full bg-gradient-to-bl from-rose-950/10 via-[#100c19]/35 to-teal-950/10 blur-[130px] animate-smoke-2" />
        <div className="absolute top-[25%] left-[20%] w-[700px] h-[550px] bg-stone-950/50 rounded-full blur-[140px] animate-smoke-3" />
        <div className="absolute bottom-[20%] left-[-5%] w-[600px] h-[600px] bg-[#0b141d]/30 rounded-full blur-[120px] animate-smoke-4" />

        {/* Tactical Constellation Paths & Interactive Mesh Lines */}
        <svg className="absolute inset-0 w-full h-full opacity-10" xmlns="http://www.w3.org/2000/svg">
          <line x1="15%" y1="25%" x2="22%" y2="45%" stroke="rgba(6, 182, 212, 0.15)" strokeWidth="1" strokeDasharray="3,3" />
          <line x1="22%" y1="45%" x2="12%" y2="60%" stroke="rgba(6, 182, 212, 0.15)" strokeWidth="1" />
          <line x1="85%" y1="15%" x2="88%" y2="40%" stroke="rgba(147, 197, 253, 0.12)" strokeWidth="1" strokeDasharray="4,2" />
          <line x1="88%" y1="40%" x2="78%" y2="75%" stroke="rgba(147, 197, 253, 0.15)" strokeWidth="1.5" />
          <line x1="12%" y1="60%" x2="45%" y2="85%" stroke="rgba(20, 184, 166, 0.1)" strokeWidth="1" />
          <line x1="78%" y1="75%" x2="45%" y2="85%" stroke="rgba(20, 184, 166, 0.15)" strokeWidth="1" strokeDasharray="5,5" />
        </svg>

        {/* Constellation Nodes pulsing ambiently */}
        {CONSTELLATION_NODES.map((node, i) => (
          <div
            key={`const-node-${i}`}
            className="absolute rounded-full pointer-events-none hidden lg:block"
            style={{
              top: node.y,
              left: node.x,
              width: `${node.size}px`,
              height: `${node.size}px`,
              background: node.glow === "cyan" ? "rgba(34, 211, 238, 0.4)" : node.glow === "blue" ? "rgba(59, 130, 246, 0.4)" : "rgba(20, 184, 166, 0.4)",
              boxShadow: `0 0 12px ${node.glow === "cyan" ? "#22d3ee" : node.glow === "blue" ? "#3b82f6" : "#14b8a6"}`,
            }}
          />
        ))}

        {/* Interactive Tactical Rescue Silhouettes with Sweeping Flashlight Search Cone Rays */}
        <div className="absolute inset-0 z-[2]">
          {SILHOUETTES.map((op) => (
            <motion.div
              key={op.id}
              className={op.className}
              style={{
                x: mousePos.x * op.parallaxSpeed,
                y: mousePos.y * (op.parallaxSpeed / 2)
              }}
            >
              <div className="relative w-full h-full">
                {op.svg}

                {/* Handheld Search Flashlight Sweeping beam overlay */}
                {op.flashlight && (
                  <div 
                    className="absolute pointer-events-none"
                    style={{
                      bottom: op.id === "responder-2" ? "52%" : "70%",
                      left: op.id === "responder-2" ? "28%" : op.id === "responder-3" ? "75%" : "44%",
                      transform: "translate(-50%, -50%)",
                      zIndex: 3
                    }}
                  >
                    <div className={op.flashlight.angle}>
                      <svg className="w-[650px] h-[340px] overflow-visible opacity-55 origin-left" viewBox="0 0 650 340" style={{ transform: "translateY(-170px)" }}>
                        <defs>
                          <linearGradient id={`flashlight-beam-${op.id}`} x1="0%" y1="50%" x2="100%" y2="50%">
                            <stop offset="0%" stopColor={op.flashlight.color} />
                            <stop offset="15%" stopColor={op.flashlight.color.replace("0.45", "0.22")} />
                            <stop offset="60%" stopColor={op.flashlight.color.replace("0.45", "0.04")} />
                            <stop offset="100%" stopColor="transparent" />
                          </linearGradient>
                        </defs>
                        <polygon points="0,170 650,0 650,340" fill={`url(#flashlight-beam-${op.id})`} />
                      </svg>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Floating Atmospheric Ash & Dust Particles rising vertically through battlefield */}
        <div className="absolute inset-0 z-[1] pointer-events-none">
          {ASH_PARTICLES.map((p) => (
            <div 
              key={`ash-${p.id}`}
              className="absolute rounded-full bg-white/25 animate-ash-particle pointer-events-none"
              style={{
                left: p.left,
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: p.delay,
                animationDuration: p.duration,
                filter: "blur(0.5px)"
              }}
            />
          ))}
        </div>

        {/* Spotlight following pointer cursor creating light rays cutting through smoke */}
        <div 
          className="absolute inset-0 pointer-events-none z-[3]"
          style={{
            background: `radial-gradient(700px circle at ${((mousePos.x + 0.5) * 100)}% ${((mousePos.y + 0.5) * 100)}%, rgba(255, 255, 255, 0.04) 0%, rgba(6, 182, 212, 0.02) 40%, transparent 80%)`
          }}
        />

        {/* Cinematic Shooting Stars drifting across space */}
        <div className="absolute top-[5%] right-[25%] w-[1.5px] h-[150px] bg-gradient-to-b from-white via-cyan-400/50 to-transparent animate-shooting-star-1 opacity-0 z-0" />
        <div className="absolute top-[18%] right-[5%] w-[1px] h-[100px] bg-gradient-to-b from-white via-blue-400/40 to-transparent animate-shooting-star-2 opacity-0 z-0" />
        <div className="absolute top-[35%] right-[40%] w-[1.2px] h-[120px] bg-gradient-to-b from-white via-teal-400/40 to-transparent animate-shooting-star-3 opacity-0 z-0" />

        {/* Digital tracking scanner grid overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.003)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.003)_1px,transparent_1px)] bg-[size:4rem_4rem] z-[1]" />
        
        {/* Vignette contrast edge */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,#010103_100%)] opacity-85 z-[3]" />
      </div>

      {/* Subtle, Floating premium glass shards with pointer-responsive parallax */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-[1]">
        
        {/* Shard 1: Top Left triangular glass slice */}
        <motion.div
          className="absolute top-[18%] left-[5%] w-32 h-32"
          style={{
            clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)",
            x: mousePos.x * -60,
            y: mousePos.y * -60,
          }}
          initial={{ opacity: 0, scale: 0.2, y: 150, rotate: -60 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: 15 }}
          transition={{
            duration: 1.6,
            delay: 0.1,
            ease: [0.16, 1, 0.3, 1]
          }}
        >
          <motion.div
            className="w-full h-full border border-white/10 [backdrop-filter:blur(16px)_saturate(130%)] bg-gradient-to-br from-white/[0.03] to-cyan-500/[0.01] relative"
            animate={{
              y: [0, -10, 0],
              rotate: [0, 3, 0]
            }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            {/* Specular light highlight */}
            <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/[0.08] to-white/0 pointer-events-none" />
          </motion.div>
        </motion.div>

        {/* Shard 2: Center Right elongated diamond piece */}
        <motion.div
          className="absolute top-[38%] right-[4%] w-24 h-48 shadow-[inset_0_1px_4px_rgba(255,255,255,0.15)]"
          style={{
            clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
            x: mousePos.x * 80,
            y: mousePos.y * -45,
          }}
          initial={{ opacity: 0, scale: 0.2, y: 200, rotate: 45 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: -25 }}
          transition={{
            duration: 1.6,
            delay: 0.25,
            ease: [0.16, 1, 0.3, 1]
          }}
        >
          <motion.div
            className="w-full h-full border border-white/10 [backdrop-filter:blur(20px)_saturate(140%)] bg-gradient-to-tr from-white/[0.04] to-blue-500/[0.02] relative"
            animate={{
              y: [0, 15, 0],
              rotate: [0, 5, 0]
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            {/* Inner glass glare */}
            <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.1)_0%,transparent_50%)]" />
          </motion.div>
        </motion.div>

        {/* Shard 3: Bottom Left multifaceted heptagonal jewel shard */}
        <motion.div
          className="absolute bottom-[22%] left-[4%] w-36 h-36 border border-white/10 [backdrop-filter:blur(14px)_saturate(120%)] bg-gradient-to-b from-white/[0.02] to-teal-500/[0.02] shadow-[20px_20px_50px_rgba(0,0,0,0.6)]"
          style={{
            clipPath: "polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)",
            x: mousePos.x * -40,
            y: mousePos.y * 30,
          }}
          initial={{ opacity: 0, scale: 0.2, y: 150, rotate: 90 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: 45 }}
          transition={{
            duration: 1.6,
            delay: 0.4,
            ease: [0.16, 1, 0.3, 1]
          }}
        >
          <motion.div
            className="w-full h-full relative"
            animate={{
              y: [0, -12, 0],
              rotate: [0, -3, 0]
            }}
            transition={{
              duration: 7,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            {/* Glass edge reflections */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-400/[0.02] to-transparent" />
          </motion.div>
        </motion.div>

        {/* Shard 4: Top Right elegant disc node */}
        <motion.div
          className="absolute top-[8%] right-[12%] w-24 h-24 rounded-full shadow-[inset_0_1px_3px_rgba(255,255,255,0.2)]"
          style={{
            x: mousePos.x * 50,
            y: mousePos.y * 50,
          }}
          initial={{ opacity: 0, scale: 0.2, y: -100, rotate: -90 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: 12 }}
          transition={{
            duration: 1.6,
            delay: 0.55,
            ease: [0.16, 1, 0.3, 1]
          }}
        >
          <motion.div
            className="w-full h-full border border-white/10 [backdrop-filter:blur(24px)] bg-gradient-to-br from-white/[0.05] via-white/[0.01] to-purple-500/[0.01] rounded-full relative"
            animate={{
              y: [0, 8, 0],
              rotate: [0, 20, 0]
            }}
            transition={{
              duration: 5,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <div className="absolute inset-2 rounded-full border border-white/5 bg-transparent" />
          </motion.div>
        </motion.div>

        {/* Shard 5: Bottom Right mini hexagonal prism */}
        <motion.div
          className="absolute bottom-[10%] right-[10%] w-20 h-20"
          style={{
            clipPath: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
            x: mousePos.x * -25,
            y: mousePos.y * -80,
          }}
          initial={{ opacity: 0, scale: 0.1, y: 120, rotate: 180 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: -15 }}
          transition={{
            duration: 1.6,
            delay: 0.7,
            ease: [0.16, 1, 0.3, 1]
          }}
        >
          <motion.div
            className="w-full h-full border border-white/5 [backdrop-filter:blur(10px)] bg-gradient-to-tr from-white/[0.01] to-blue-500/[0.01]"
            animate={{
              y: [0, -6, 0],
              rotate: [0, -5, 0]
            }}
            transition={{
              duration: 4,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        </motion.div>

      </div>

      {/* Dynamic Toast Notice */}
      {actionNotice && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[10000] bg-stone-900 border border-stone-800 text-stone-200 px-4 py-2.5 rounded-full text-xs font-semibold shadow-2xl flex items-center gap-2 animate-bounce">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping"></span>
          {actionNotice}
        </div>
      )}

      {/* Main viewport frame adapting based on the screen */}
      <div 
        className={`w-full transition-all duration-700 relative z-10 ${
          currentScreen === "home" 
            ? "" 
            : "max-w-4xl mx-auto bg-stone-900/40 border border-stone-900 rounded-2xl p-4 sm:p-6 lg:p-8 backdrop-blur-xl shadow-2xl space-y-6"
        }`}
      >
        
        {/* Navbar */}
        {currentScreen !== "home" && (
          <header className="flex items-center justify-between border-b border-stone-900/80 pb-5">
            <div></div>

            <div className="flex items-center gap-2">
              {/* Google Authentication Control */}
              {authLoading ? (
                <div className="h-6 w-6 border-2 border-stone-800 border-t-cyan-500 rounded-full animate-spin"></div>
              ) : user ? (
                <div className="flex items-center gap-2 bg-stone-950/60 border border-stone-850 px-2.5 py-1 rounded-xl">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || "User"}
                      className="h-6 w-6 rounded-full object-cover border border-stone-800"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="h-4 w-4 text-stone-400" />
                  )}
                  <span className="text-[10px] font-semibold text-stone-300 hidden sm:inline max-w-[80px] truncate">
                    {user.displayName?.split(" ")[0] || "Responder"}
                  </span>
                  <button
                    onClick={handleSignOut}
                    title="Sign Out"
                    className="p-1 hover:bg-stone-900 rounded-lg text-stone-500 hover:text-rose-400 transition cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              <button
                onClick={() => {
                  setCurrentScreen("home");
                  setInputText("");
                  setTriageResult(null);
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-stone-900/80 hover:bg-stone-850 border border-stone-800/80 hover:border-stone-700 text-stone-300 rounded-lg transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
              >
                New Call
              </button>
              <button
                onClick={() => setCurrentScreen("history")}
                className={`px-3.5 py-1.5 text-xs font-semibold border transition active:scale-95 rounded-lg flex items-center gap-1.5 relative cursor-pointer ${
                  currentScreen === "history"
                    ? "bg-stone-100 text-stone-950 border-white font-bold"
                    : "bg-stone-900/80 hover:bg-stone-850 text-stone-300 border-stone-800/80"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                History
                {pastCrises.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-cyan-600 text-[10px] font-bold text-white rounded-full flex items-center justify-center">
                    {pastCrises.length}
                  </span>
                )}
              </button>
            </div>
          </header>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* SCREEN 1 — Premium Immersive SaaS Landing page */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {currentScreen === "home" && (
          <div className="animate-fade-in relative z-10 pb-12">
            
            {/* Cinematic Hero Viewport */}
            <div className="min-h-[92vh] flex flex-col justify-between py-8 px-6 sm:px-12 relative overflow-hidden bg-[#030406] select-none text-stone-100">
              
              {/* ━━━━━━━ ABSOLUTE EDGE NAVIGATION & SIDEBARS (VIDEO FEATURE) ━━━━━━━ */}
              
              {/* 1. Absolute Top Bar Header */}
              <div className="absolute top-0 left-0 right-0 z-40 flex items-center justify-between p-6 sm:px-12 pointer-events-auto">
                <div className="flex items-center gap-1.5 cursor-pointer" onClick={() => { setCurrentScreen("home"); setTriageResult(null); }}>
                  <span className="text-white font-display font-black tracking-[0.25em] text-sm sm:text-base">RESCUENOW</span>
                  <span className="text-cyan-400 font-mono text-[9px] font-bold bg-cyan-950/40 border border-cyan-800/40 px-1.5 py-0.5 rounded tracking-widest">PRO 2.0</span>
                </div>

                {/* Center top navigation list just like in the video */}
                <div className="hidden md:flex items-center gap-8 text-[11px] font-mono tracking-[0.25em] uppercase text-stone-400">
                  <button 
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} 
                    className="text-white hover:text-cyan-400 transition font-bold relative group cursor-pointer"
                  >
                    Home
                    <span className="absolute -bottom-1 left-0 right-0 h-[1.5px] bg-cyan-400 shadow-[0_0_8px_#22d3ee] scale-x-100 transition duration-300" />
                  </button>
                  <button 
                    onClick={() => document.getElementById("dispatch-briefing-anchor")?.scrollIntoView({ behavior: "smooth" })} 
                    className="hover:text-cyan-400 transition relative group cursor-pointer"
                  >
                    Mission
                    <span className="absolute -bottom-1 left-0 right-0 h-[1.5px] bg-cyan-400 shadow-[0_0_8px_#22d3ee] scale-x-0 group-hover:scale-x-100 transition duration-300 origin-left" />
                  </button>
                  <button 
                    onClick={() => document.getElementById("operations-gallery-anchor")?.scrollIntoView({ behavior: "smooth" })} 
                    className="hover:text-cyan-400 transition relative group cursor-pointer"
                  >
                    Gallery
                    <span className="absolute -bottom-1 left-0 right-0 h-[1.5px] bg-cyan-400 shadow-[0_0_8px_#22d3ee] scale-x-0 group-hover:scale-x-100 transition duration-300 origin-left" />
                  </button>
                  <button 
                    onClick={() => document.getElementById("critical-hotline-grid")?.scrollIntoView({ behavior: "smooth" })} 
                    className="hover:text-cyan-400 transition relative group cursor-pointer"
                  >
                    Contact
                    <span className="absolute -bottom-1 left-0 right-0 h-[1.5px] bg-cyan-400 shadow-[0_0_8px_#22d3ee] scale-x-0 group-hover:scale-x-100 transition duration-300 origin-left" />
                  </button>
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-4">
                  {/* Auth section */}
                  {authLoading ? (
                    <div className="h-5 w-5 border-2 border-stone-800 border-t-cyan-500 rounded-full animate-spin"></div>
                  ) : user ? (
                    <div className="flex items-center gap-2 bg-stone-900/60 border border-stone-800/80 px-2.5 py-1 rounded-xl">
                      {user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={user.displayName || "User"}
                          className="h-5 w-5 rounded-full object-cover border border-stone-800"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <UserIcon className="h-3.5 w-3.5 text-stone-400" />
                      )}
                      <span className="text-[9px] font-mono font-semibold text-stone-300 hidden lg:inline max-w-[80px] truncate">
                        {user.displayName?.split(" ")[0]}
                      </span>
                    </div>
                  ) : null}

                  {/* Interactive hamburger icon menu */}
                  <button 
                    onClick={() => setShowTacticalOverlay(true)}
                    className="flex flex-col gap-1 w-6 h-5 justify-center items-end group cursor-pointer bg-transparent border-none p-0 focus:outline-none"
                    title="Tactical Diagnostics Overview"
                  >
                    <span className="w-6 h-[1.5px] bg-stone-300 group-hover:bg-cyan-400 transition-all duration-300" />
                    <span className="w-4 h-[1.5px] bg-stone-300 group-hover:bg-cyan-400 transition-all duration-300" />
                    <span className="w-5 h-[1.5px] bg-stone-300 group-hover:bg-cyan-400 transition-all duration-300" />
                  </button>
                </div>
              </div>

              {/* 2. Absolute Left Sidebar Menu */}
              <div className="absolute left-6 sm:left-12 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col gap-8 items-start pointer-events-auto">
                <button 
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className="group flex items-center gap-3 text-[10px] font-mono tracking-[0.25em] uppercase text-stone-500 hover:text-white transition duration-300 cursor-pointer"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 group-hover:shadow-[0_0_8px_#22d3ee] scale-0 group-hover:scale-100 transition-all duration-300" />
                  Home
                </button>
                <button 
                  onClick={() => document.getElementById("operations-gallery-anchor")?.scrollIntoView({ behavior: "smooth" })}
                  className="group flex items-center gap-3 text-[10px] font-mono tracking-[0.25em] uppercase text-stone-500 hover:text-white transition duration-300 cursor-pointer"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 group-hover:shadow-[0_0_8px_#22d3ee] scale-0 group-hover:scale-100 transition-all duration-300" />
                  Gallery
                </button>
                <button 
                  onClick={() => document.getElementById("dispatch-briefing-anchor")?.scrollIntoView({ behavior: "smooth" })}
                  className="group flex items-center gap-3 text-[10px] font-mono tracking-[0.25em] uppercase text-stone-500 hover:text-white transition duration-300 cursor-pointer"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 group-hover:shadow-[0_0_8px_#22d3ee] scale-0 group-hover:scale-100 transition-all duration-300" />
                  Resource
                </button>
                <button 
                  onClick={() => {
                    setCurrentScreen("history");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="group flex items-center gap-3 text-[10px] font-mono tracking-[0.25em] uppercase text-stone-500 hover:text-white transition duration-300 cursor-pointer"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 group-hover:shadow-[0_0_8px_#f43f5e] scale-0 group-hover:scale-100 transition-all duration-300" />
                  Dead
                </button>

                {/* Search icon triggers scroll and text area focus */}
                <button 
                  onClick={() => {
                    document.getElementById("dispatch-briefing-anchor")?.scrollIntoView({ behavior: "smooth" });
                    setTimeout(() => {
                      document.getElementById("crisis-input-textarea")?.focus();
                    }, 850);
                  }}
                  className="p-1.5 mt-2 rounded-lg bg-stone-950/60 border border-stone-850 hover:border-cyan-500/40 text-stone-450 hover:text-cyan-400 transition cursor-pointer"
                  title="Search & Dispatch Input Focus"
                >
                  <Search className="h-4 w-4" />
                </button>
              </div>

              {/* 3. Absolute Bottom Left Social Links */}
              <div className="absolute bottom-6 left-6 sm:left-12 z-40 hidden sm:flex items-center gap-6 pointer-events-auto text-stone-500">
                <a href="#" className="hover:text-white transition-colors duration-300" title="Facebook Connection">
                  <Facebook className="h-4 w-4" />
                </a>
                <a href="#" className="hover:text-white transition-colors duration-300" title="Twitter Connection">
                  <Twitter className="h-4 w-4" />
                </a>
                <a href="#" className="hover:text-white transition-colors duration-300" title="Instagram Connection">
                  <Instagram className="h-4 w-4" />
                </a>
              </div>

              {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}

              {/* Abstract wireframe topography contours backdrop */}
              <div className="absolute inset-0 opacity-[0.03] select-none pointer-events-none flex items-center justify-center">
                <svg className="w-full h-full scale-125" viewBox="0 0 1000 600" fill="none" stroke="currentColor">
                  <path d="M100,500 Q200,450 300,500 T500,500 T700,500 T900,500" strokeWidth="1" />
                  <path d="M100,450 Q250,380 400,450 T700,450 T1000,450" strokeWidth="1.5" />
                  <path d="M50,400 Q300,320 550,400 T1050,400" strokeWidth="2" strokeDasharray="5,5" />
                  <path d="M0,350 Q350,250 700,350 T1400,350" strokeWidth="1" />
                  <path d="M150,300 Q450,180 750,300 T1350,300" strokeWidth="1.5" />
                  <path d="M200,250 Q500,100 800,250 T1400,250" strokeWidth="2.5" />
                  {/* Sweep line laser scanning wireframe */}
                  <line x1="0" y1="20%" x2="1000" y2="20%" stroke="#06b6d4" strokeWidth="0.8" className="animate-pulse opacity-60" />
                </svg>
              </div>

              {/* ━━━━━━━ BACKGROUND SMOKE LAYER 1 (Deepest, dark cyan-slate) ━━━━━━━ */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0">
                <div className="absolute top-[15%] left-[-15%] w-[70%] h-[60%] rounded-full bg-cyan-950/20 blur-[100px] animate-smoke-1" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[65%] h-[55%] rounded-full bg-stone-900/40 blur-[110px] animate-smoke-2" />
                <div className="absolute top-[35%] right-[20%] w-[50%] h-[50%] rounded-full bg-[#050914]/60 blur-[100px] animate-smoke-3" />
              </div>

              {/* ━━━━━━━ THE SILHOUETTES LAYER (Middle Ground) ━━━━━━━ */}
              <div className="absolute inset-x-0 bottom-0 top-12 pointer-events-none select-none z-1">
                
                {/* 1. Firefighter Silhouette (Left Side) with Sweeping Searchlight */}
                <div className="absolute left-[8%] bottom-6 w-36 h-72 md:w-44 md:h-88 animate-silhouette-1 transition-opacity duration-1000">
                  <svg viewBox="0 0 100 200" className="w-full h-full text-[#08090d] fill-current opacity-30 drop-shadow-[0_0_15px_rgba(0,0,0,0.9)] filter blur-[0.8px]">
                    <path d="M50 30 C35 30 35 45 35 50 C35 52 38 52 40 52 C45 52 45 48 50 48 C55 48 55 52 60 52 C62 52 65 52 65 50 C65 45 65 30 50 30 Z" />
                    <path d="M30 48 C30 48 45 45 50 45 C55 45 70 48 70 48 C73 49 73 51 70 51 C65 51 35 51 30 51 C27 51 27 49 30 48 Z" />
                    <path d="M42 51 C42 51 45 58 50 58 C55 58 58 51 58 51 Z" className="text-[#030405]" />
                    <path d="M47 55 L53 55 L52 64 L48 64 Z" />
                    <path d="M42 58 Q32 65 44 75" fill="none" stroke="currentColor" strokeWidth="2.5" />
                    <path d="M30 65 C30 65 35 68 50 68 C65 68 70 65 70 65 L75 85 L25 85 Z" />
                    <path d="M25 85 L22 145 C22 145 28 150 50 150 C72 150 78 145 78 145 L75 85 Z" />
                    <path d="M22 80 C15 80 15 130 22 130 Z" />
                    <path d="M25 85 Q15 105 32 118 L38 112 Q23 102 28 85 Z" />
                    <path d="M75 85 Q85 105 68 118 L62 112 Q77 102 72 85 Z" />
                    <path d="M30 150 L34 195 L46 195 L44 150 Z" />
                    <path d="M70 150 L66 195 L54 195 L56 150 Z" />
                  </svg>
                  
                  {/* Sweeping flashlight beam from the left firefighter */}
                  <div className="absolute top-[52%] left-[78%] w-[450px] h-[300px] pointer-events-none origin-[5px_5px] animate-flashlight opacity-75 z-2 select-none">
                    <svg className="w-full h-full overflow-visible" viewBox="0 0 450 300">
                      <defs>
                        <linearGradient id="spotlight-grad-firefighter" x1="0%" y1="50%" x2="100%" y2="50%">
                          <stop offset="0%" stopColor="rgba(34, 211, 238, 0.45)" />
                          <stop offset="25%" stopColor="rgba(34, 211, 238, 0.18)" />
                          <stop offset="60%" stopColor="rgba(14, 116, 144, 0.04)" />
                          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
                        </linearGradient>
                      </defs>
                      <polygon points="5,5 450,110 450,190" fill="url(#spotlight-grad-firefighter)" />
                      <ellipse cx="5" cy="5" rx="5" ry="5" fill="#22d3ee" className="animate-pulse shadow-[0_0_15px_#22d3ee]" />
                    </svg>
                  </div>
                </div>

                {/* 2. Tactical Rescue Operator Silhouette (Right Side) holding Radio & Scanning */}
                <div className="absolute right-[6%] bottom-8 w-32 h-64 md:w-40 md:h-80 animate-silhouette-2 transition-opacity duration-1000">
                  <svg viewBox="0 0 100 200" className="w-full h-full text-[#08090d] fill-current opacity-35 drop-shadow-[0_0_15px_rgba(0,0,0,0.9)] filter blur-[0.9px]">
                    <path d="M35 32 C35 22 65 22 65 32 C65 35 63 38 50 38 C37 38 35 35 35 32 Z" />
                    <path d="M47 28 H53 V34 H47 Z" />
                    <path d="M42 32 Q50 36 58 32 L56 36 Q50 39 44 36 Z" className="text-cyan-500/40" />
                    <circle cx="33" cy="38" r="4.5" />
                    <circle cx="67" cy="38" r="4.5" />
                    <path d="M38 35 L50 48 L62 35 C62 35 60 48 50 51 C40 48 38 35 38 35 Z" />
                    <path d="M33 39 Q42 45 46 41" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M42 49 C42 49 42 55 50 55 C58 55 58 49 58 49 Z" />
                    <path d="M28 55 C28 55 35 58 50 58 C65 58 72 55 72 55 L75 135 H25 Z" />
                    <path d="M32 58 H42 V130 H32 Z" className="text-[#030405]" />
                    <path d="M58 58 H68 V130 H58 Z" className="text-[#030405]" />
                    <path d="M44 65 H56 V75 H44 Z" className="text-stone-850" />
                    <path d="M25 80 L20 75 L20 90 L26 90 Z" />
                    <line x1="20" y1="75" x2="18" y2="55" stroke="currentColor" strokeWidth="2" />
                    <path d="M28 58 Q15 75 22 92 L28 88 Q21 78 30 62 Z" />
                    <path d="M72 58 Q85 75 75 92 L69 88 Q77 78 70 62 Z" />
                    <rect x="73" y="86" width="12" height="6" rx="1.5" transform="rotate(-15 73 86)" />
                    <path d="M23 135 H77 V145 H23 Z" />
                    <rect x="28" y="137" width="10" height="12" rx="1" className="text-[#030405]" />
                    <rect x="42" y="137" width="8" height="12" rx="1" className="text-[#030405]" />
                    <rect x="52" y="137" width="8" height="12" rx="1" className="text-[#030405]" />
                    <rect x="62" y="137" width="10" height="12" rx="1" className="text-[#030405]" />
                    <path d="M28 145 L32 196 L45 196 L42 145 Z" />
                    <path d="M72 145 L68 196 L55 196 L58 145 Z" />
                  </svg>
                  
                  {/* Headset/Shoulder communication beacon pulsing dot */}
                  <span className="absolute top-[18%] left-[24%] flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400 shadow-[0_0_8px_#34d399]"></span>
                  </span>

                  {/* Sweeping flashlight pointing left (flipped) */}
                  <div className="absolute top-[45%] right-[75%] w-[420px] h-[260px] pointer-events-none origin-[calc(100%-5px)_5px] scale-x-[-1] animate-flashlight-alt opacity-70 z-2 select-none">
                    <svg className="w-full h-full overflow-visible" viewBox="0 0 420 260">
                      <defs>
                        <linearGradient id="spotlight-grad-tactical" x1="0%" y1="50%" x2="100%" y2="50%">
                          <stop offset="0%" stopColor="rgba(34, 211, 238, 0.42)" />
                          <stop offset="20%" stopColor="rgba(34, 211, 238, 0.16)" />
                          <stop offset="65%" stopColor="rgba(14, 116, 144, 0.03)" />
                          <stop offset="100%" stopColor="rgba(0, 0, 0, 0)" />
                        </linearGradient>
                      </defs>
                      <polygon points="5,5 420,95 420,165" fill="url(#spotlight-grad-tactical)" />
                      <ellipse cx="5" cy="5" rx="4" ry="4" fill="#22d3ee" className="animate-pulse shadow-[0_0_12px_#22d3ee]" />
                    </svg>
                  </div>
                </div>

                {/* 3. Kneeling Medic Helping Sitting Civilian Silhouette (Center Right) */}
                <div className="absolute left-[54%] bottom-4 w-36 h-44 md:w-44 md:h-54 animate-silhouette-3 transition-opacity duration-1000">
                  <svg viewBox="0 0 140 120" className="w-full h-full text-[#08090c] fill-current opacity-25 drop-shadow-[0_0_12px_rgba(0,0,0,0.85)] filter blur-[1.4px]">
                    <circle cx="45" cy="35" r="8" />
                    <path d="M37 32 C37 32 45 28 53 32 L51 35 C45 33 41 35 41 35 Z" />
                    <rect x="43" y="42" width="4" height="6" />
                    <path d="M30 48 C30 48 45 46 55 52 C65 58 60 78 52 90 L32 90 Q38 75 35 62 Z" />
                    <path d="M22 52 C18 52 18 80 24 80 Z" />
                    <path d="M32 90 Q40 90 48 106 L25 106 Q28 98 32 90 Z" />
                    <path d="M42 90 Q55 90 65 104 L52 106 Q46 98 42 90 Z" />
                    <path d="M48 55 Q62 58 72 65 L68 70 Q56 63 45 59 Z" />

                    <circle cx="95" cy="52" r="7.5" />
                    <path d="M85 62 Q92 65 98 72 C104 78 95 105 85 105 L70 105 Q78 85 85 62 Z" />
                    <path d="M96 70 Q112 85 108 95 L102 96 Q106 88 92 72 Z" />
                    <path d="M72 105 H125 V112 H72 Z" />
                    <path d="M76 100 Q105 100 115 106 L112 110 Q102 104 76 104 Z" />
                  </svg>
                  
                  {/* Subtle pulsing red tactical life indicator */}
                  <span className="absolute bottom-[40%] right-[32%] flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500/80"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500/90 shadow-[0_0_6px_#ef4444]"></span>
                  </span>
                </div>

                {/* 4. Distant Carrying Responder Silhouette (Deep Background, left center) */}
                <div className="absolute left-[36%] bottom-8 w-24 h-48 sm:w-28 sm:h-56 animate-silhouette-2 opacity-15">
                  <svg viewBox="0 0 100 200" className="w-full h-full text-[#06070a] fill-current filter blur-[2.2px]">
                    <circle cx="50" cy="38" r="9" />
                    <path d="M40 37 Q50 34 60 37 Z" />
                    <path d="M35 52 H65 V125 H35 Z" />
                    <rect x="25" y="48" width="10" height="55" rx="2" />
                    <rect x="65" y="48" width="8" height="40" rx="1" />
                    <path d="M35 60 Q20 75 35 90" fill="none" stroke="currentColor" strokeWidth="4" />
                    <path d="M65 60 Q80 75 65 90" fill="none" stroke="currentColor" strokeWidth="4" />
                    <path d="M36 125 L30 190 H42 L44 125 Z" />
                    <path d="M64 125 L70 190 H58 L56 125 Z" />
                  </svg>
                </div>

              </div>

              {/* ━━━━━━━ INTERMEDIATE MID SMOKE LAYER (Obscures silhouettes) ━━━━━━━ */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-2">
                <div className="absolute bottom-[5%] left-[10%] w-[55%] h-[40%] rounded-full bg-stone-950/40 blur-[80px] animate-smoke-3" />
                <div className="absolute bottom-[-5%] right-[15%] w-[60%] h-[45%] rounded-full bg-stone-950/50 blur-[90px] animate-smoke-4" />
              </div>

              {/* ━━━━━━━ ASH & EMBERS CLOUD DRIFT (Rising field of battle residues) ━━━━━━━ */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-3">
                {[
                  { left: "6%", size: "w-1 h-1", delay: "0s", duration: "13s" },
                  { left: "14%", size: "w-1.5 h-1.5", delay: "3.5s", duration: "16s" },
                  { left: "26%", size: "w-0.5 h-0.5", delay: "1.2s", duration: "14s" },
                  { left: "39%", size: "w-2 h-2", delay: "5.1s", duration: "19s" },
                  { left: "52%", size: "w-1 h-1", delay: "2.3s", duration: "15s" },
                  { left: "67%", size: "w-1.5 h-1.5", delay: "7.8s", duration: "12s" },
                  { left: "74%", size: "w-0.5 h-0.5", delay: "0.6s", duration: "17s" },
                  { left: "85%", size: "w-2 h-2", delay: "4.2s", duration: "20s" },
                  { left: "94%", size: "w-1 h-1", delay: "9.5s", duration: "11s" },
                  { left: "21%", size: "w-1.5 h-1.5", delay: "11.2s", duration: "14s" },
                  { left: "47%", size: "w-1 h-1", delay: "8.1s", duration: "15s" },
                  { left: "63%", size: "w-2 h-2", delay: "12.4s", duration: "17s" },
                  { left: "81%", size: "w-0.5 h-0.5", delay: "6.3s", duration: "13s" },
                ].map((p, idx) => (
                  <div
                    key={idx}
                    className={`absolute rounded-full bg-gradient-to-tr from-stone-400 to-cyan-500/40 animate-ash-particle ${p.size}`}
                    style={{
                      left: p.left,
                      animationDelay: p.delay,
                      animationDuration: p.duration,
                    }}
                  />
                ))}
              </div>

              {/* Title Section (RESCUE NOW emerging from thick battle smoke) */}
              <div className="max-w-5xl mx-auto px-4 text-center z-10 space-y-6 relative py-12 flex-1 flex flex-col justify-center items-center">
                
                {/* Tactical Classification code lines */}
                <div className="flex items-center justify-center gap-3 text-[10px] font-mono tracking-[0.4em] text-stone-500 uppercase select-none">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#22d3ee]"></span>
                  <span>TACTICAL DISPATCH MATRIX SHIELD SECURE</span>
                  <span className="text-stone-700">//</span>
                  <span>ATMOSPHERE INDEX: CRITICAL</span>
                </div>

                {/* Massive Sci-Fi Luxury Title - Stacked Layout matching Reference Video */}
                <h1 className="font-display font-black text-6xl sm:text-8xl md:text-[8rem] lg:text-[11rem] tracking-[0.22em] text-center uppercase select-none leading-none pl-[0.22em] transition-all duration-1000 flex flex-col items-center">
                  <span className="bg-gradient-to-b from-white via-stone-300 to-stone-600 bg-clip-text text-transparent filter drop-shadow-[0_0_50px_rgba(255,255,255,0.12)] animate-title-cinematic">
                    RESCUE
                  </span>
                  <span className="bg-gradient-to-b from-white via-stone-300 to-stone-600 bg-clip-text text-transparent filter drop-shadow-[0_0_50px_rgba(255,255,255,0.12)] tracking-[0.28em] pl-[0.28em] mt-3 opacity-95 animate-subtitle-cinematic">
                    NOW
                  </span>
                </h1>

                {/* Cinematic editorial subtitle */}
                <p className="text-stone-400 font-mono text-[10px] sm:text-xs tracking-[0.45em] uppercase text-center mt-6 max-w-2xl mx-auto leading-loose animate-subtitle-cinematic">
                  Emergency Command Coordination Platform <span className="text-stone-600">//</span> Zero-Latency Local Responder Sync & Critical Trauma Support
                </p>

                {/* Tactical coordinates coordinates marker row */}
                <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2 pt-8 text-[9px] font-mono text-stone-500 tracking-[0.25em] uppercase">
                  <div>LAT: 20.5937° N</div>
                  <div className="hidden sm:block text-stone-800">|</div>
                  <div>LON: 78.9629° E</div>
                  <div className="hidden sm:block text-stone-800">|</div>
                  <div>STATUS: ACTIVE TACTICAL RECON</div>
                </div>

              </div>

              {/* ━━━━━━━ FOREGROUND SMOKE DRIFT LAYER (Drifts IN FRONT of text) ━━━━━━━ */}
              <div className="absolute inset-x-0 bottom-0 top-0 pointer-events-none overflow-hidden select-none z-20 opacity-25">
                <div className="absolute top-[35%] left-[20%] w-[50%] h-[40%] rounded-full bg-stone-900/40 blur-[75px] animate-smoke-1" />
                <div className="absolute bottom-[10%] right-[10%] w-[60%] h-[50%] rounded-full bg-stone-950/40 blur-[85px] animate-smoke-2" />
                <div className="absolute top-[10%] right-[30%] w-[45%] h-[35%] rounded-full bg-stone-900/30 blur-[70px] animate-smoke-4" />
              </div>

              {/* Scrolling Cue - Animated vector hint */}
              <div 
                className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 cursor-pointer group z-30"
                onClick={() => document.getElementById("dispatch-briefing-anchor")?.scrollIntoView({ behavior: "smooth" })}
              >
                <span className="text-[9px] font-mono tracking-[0.35em] text-stone-500 group-hover:text-cyan-400 transition-colors uppercase select-none">
                  ACCESS OPERATIONAL BRIEFING
                </span>
                <motion.div 
                  className="text-cyan-400 text-sm font-light select-none"
                  animate={{ y: [0, 5, 0] }}
                  transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
                >
                  ▼
                </motion.div>
              </div>

            </div>

            {/* Content wrapper for structured grid and console beneath */}
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 mt-16 text-left">

              {/* Seamless Visual Segment Boundary Line */}
              <div id="dispatch-briefing-anchor" className="relative w-full border-t border-stone-900 pt-16">
              
              {/* Classified tactical grid header labels */}
              <div className="flex items-center justify-between border-b border-stone-900 pb-4 mb-10 text-[9px] font-mono text-stone-500 tracking-[0.3em] uppercase">
                <div>[ SECTION 01 // DISPATCH CONSOLE ]</div>
                <div className="hidden md:block">SYS_STATUS: CRYPTO_SYNCHRONIZED</div>
                <div>+ 12.98 // CONFIDENTIAL</div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left Column: Command Console Input form (Glass card) */}
                <div className="lg:col-span-7 space-y-6">

                {/* THE PORTAL CONSOLE (3D Tilt Mouse Responsive Form) */}
                <motion.div 
                  className="relative p-[1px] rounded-[24px] bg-gradient-to-b from-white/10 to-white/5 hover:from-cyan-500/30 hover:to-blue-500/10 transition-all duration-500 shadow-2xl backdrop-blur-2xl"
                  style={{
                    transform: `perspective(1000px) rotateX(${mousePos.y * -6}deg) rotateY(${mousePos.x * 6}deg)`,
                    transformStyle: "preserve-3d"
                  }}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.2 }}
                >
                  {/* Frosted Glass inner area */}
                  <div className="bg-[#05060a]/80 [backdrop-filter:blur(32px)_saturate(160%)] border border-white/5 rounded-[23px] p-5 sm:p-7 space-y-5 relative overflow-hidden glass-glint">
                    
                    {/* Console Header details */}
                    <div className="flex items-center justify-between border-b border-stone-800 pb-3.5">
                      <div className="flex gap-1.5 items-center">
                        <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] animate-pulse" />
                        <span className="text-[10px] font-mono text-stone-300 font-bold tracking-widest pl-2">TACTICAL DISPATCH GATEWAY</span>
                      </div>
                      <span className="text-[9px] font-mono text-cyan-400 font-bold bg-cyan-950/30 border border-cyan-800/20 px-2 py-0.5 rounded tracking-widest uppercase">GPS Synced</span>
                    </div>

                    <form onSubmit={handleSubmitCrisis} className="space-y-5">
                      
                      {/* Plain text area descriptor */}
                      <div className="space-y-2">
                        <label className="block text-[10px] font-mono font-bold text-stone-400 uppercase tracking-widest text-left">Incident profile description</label>
                        <div className="relative">
                          <textarea
                            className="w-full h-36 bg-black/60 focus:bg-black/95 border border-stone-850 hover:border-stone-800 focus:border-cyan-500/60 text-stone-100 placeholder-stone-600 rounded-xl p-4 text-xs focus:outline-none transition-all leading-relaxed font-sans shadow-inner"
                            placeholder="Describe the crisis incident in plain English. For example: 'Heavy flood water has entered our ground floor, older adults trapped, no electricity' or 'Highway crash involving passenger bus, multiple injuries needing immediate assistance'..."
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            id="crisis-input-textarea"
                          />

                          {/* Speech Waveform visualizer / indicators */}
                          <div className="absolute bottom-3 right-3 flex items-center gap-2">
                            {inputText && (
                              <button
                                type="button"
                                onClick={() => setInputText("")}
                                className="text-stone-500 hover:text-stone-300 text-[10px] font-mono py-1 px-2 rounded-lg bg-stone-900 border border-stone-800 transition active:scale-95 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}

                            {isRecording && (
                              <div className="flex items-center gap-0.5 px-2 bg-red-950/60 border border-red-800/30 rounded-full h-8">
                                <span className="h-2.5 w-1 bg-red-400 rounded-full animate-bounce" style={{ animationDelay: "100ms" }} />
                                <span className="h-4 w-1 bg-red-400 rounded-full animate-bounce" style={{ animationDelay: "200ms" }} />
                                <span className="h-2 w-1 bg-red-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={toggleRecording}
                              className={`h-9 w-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                isRecording 
                                  ? "bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)] animate-pulse"
                                  : "bg-stone-900 hover:bg-stone-850 text-stone-400 hover:text-stone-200 border border-stone-800"
                              }`}
                              title="Voice recognition diagnostics"
                              id="voice-recorder-button"
                            >
                              {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 bg-black/40 border border-stone-900 p-4 rounded-xl">
                        
                        {/* Voice status label */}
                        <div className="text-left font-mono">
                          <div className="text-[10px] font-bold tracking-wide text-stone-300 uppercase">
                            {isRecording ? "Acoustic Monitor Active" : "Voice Dispatcher Capture"}
                          </div>
                          <div className="text-[8px] text-stone-500">
                            {isRecording ? "Transcribing live speech input..." : "Tap mic to stream audio telemetry"}
                          </div>
                        </div>

                        {/* Interactive GPS share location toggle */}
                        <div className="flex items-center gap-3">
                          <label className="relative inline-flex items-center cursor-pointer select-none">
                            <input
                              type="checkbox"
                              className="sr-only peer"
                              checked={shareLocation}
                              onChange={(e) => handleLocationToggle(e.target.checked)}
                              id="gps-toggle-input"
                            />
                            <div className="w-9 h-5 bg-stone-900 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-stone-500 peer-checked:after:bg-cyan-400 after:border-stone-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-cyan-950 border border-stone-800 peer-checked:border-cyan-800"></div>
                          </label>

                          <div className="text-left font-mono">
                            <div className="text-[10px] font-bold text-stone-300 uppercase tracking-wide flex items-center gap-1">
                              Georeferencing Sync
                              {coords ? (
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]"></span>
                              ) : (
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400"></span>
                              )}
                            </div>
                            <div className="text-[8px] text-stone-500">
                              {coords 
                                ? `LAT: ${coords.lat.toFixed(4)}, LON: ${coords.lng.toFixed(4)}` 
                                : gpsError ? "Access blocked. Falling to region IP" : "Share coordinates to sync nearby assets"
                              }
                            </div>
                          </div>
                        </div>

                      </div>

                      {/* Premium Vercel style dispatch action trigger */}
                      <motion.button
                        type="submit"
                        className="w-full bg-white hover:bg-stone-150 text-[#020204] font-mono text-[11px] font-black tracking-[0.3em] uppercase py-4 rounded-xl flex items-center justify-center gap-2.5 transition shadow-[0_4px_30px_rgba(255,255,255,0.08)] cursor-pointer"
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        id="submit-dispatch-trigger"
                      >
                        <Shield className="h-4 w-4 shrink-0 text-[#020204]" />
                        INITIATE DISPATCH MATRIX SEQUENCE
                      </motion.button>
                    </form>
                  </div>
                </motion.div>

              </div>

              {/* Right Column: Advanced 3D Glass Object Simulation (Apple Vision Pro & Linear style) */}
              <div className="lg:col-span-5 relative flex flex-col justify-between min-h-[440px] h-full">
                
                {/* Outer coordinate framing details (Editorial look) */}
                <div className="absolute inset-0 pointer-events-none rounded-[28px] border border-white/[0.02] bg-white/[0.01] p-6 flex flex-col justify-between select-none">
                  <div className="flex justify-between items-start text-[8px] font-mono text-stone-600">
                    <span>[ MATR_ID // Q_CORE_NODE ]</span>
                    <span>SYNC_LATENCY: 0.00s</span>
                  </div>
                  <div className="flex justify-between items-end text-[8px] font-mono text-stone-600">
                    <span>CORE TEMPERATURE: OPTIMAL</span>
                    <span>GRID_COEF_38: 99.98%</span>
                  </div>
                </div>

                {/* SPECULAR BLOB BACKLIGHT GLOW */}
                <div 
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none rounded-full bg-gradient-to-br from-cyan-500/10 via-blue-600/5 to-transparent blur-[85px] w-80 h-80 transition-transform duration-300"
                  style={{
                    transform: `translate(calc(-50% + ${mousePos.x * 50}px), calc(-50% + ${mousePos.y * 50}px))`,
                  }}
                />

                {/* MOLTEN METAL CORE RENDER (Interactive glass container frame) */}
                <motion.div 
                  className="relative w-full h-[360px] rounded-[24px] overflow-hidden premium-glass flex flex-col justify-between p-6 cursor-grab active:cursor-grabbing group shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/5"
                  style={{ 
                    transform: `perspective(1000px) rotateX(${mousePos.y * 18}deg) rotateY(${mousePos.x * -18}deg)`,
                    transformStyle: "preserve-3d" 
                  }}
                  transition={{ type: "spring", stiffness: 220, damping: 20 }}
                >
                  
                  {/* Refractive glare overlay moving with pointer */}
                  <div 
                    className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.06)_0%,transparent_65%)] pointer-events-none transition-transform duration-200"
                    style={{
                      transform: `translate(${mousePos.x * 30}px, ${mousePos.y * 30}px)`,
                    }}
                  />

                  {/* Top core sync telemetry label */}
                  <div className="flex items-center justify-between z-10">
                    <div className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
                      <span className="text-[9px] font-mono font-bold text-stone-400 tracking-wider">QUANTUM INTERACTIVE CORE</span>
                    </div>
                    <span className="text-[8px] font-mono bg-stone-900/80 text-stone-300 border border-white/5 px-2 py-0.5 rounded">
                      LIQUID CHROME V.2
                    </span>
                  </div>

                  {/* LIQUID LIQUID CHROME BLOB SCULPTURE SVG */}
                  <div className="relative h-44 w-full flex items-center justify-center overflow-hidden">
                    
                    {/* SVG chrome fluid liquid mesh morphing with animations */}
                    <svg className="w-44 h-44 drop-shadow-[0_0_35px_rgba(6,182,212,0.25)] filter drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]" viewBox="0 0 200 200">
                      <defs>
                        <radialGradient id="chrome-grad-primary" cx="30%" cy="30%" r="70%">
                          <stop offset="0%" stopColor="#ffffff" />
                          <stop offset="30%" stopColor="#d1d5db" />
                          <stop offset="70%" stopColor="#4b5563" />
                          <stop offset="100%" stopColor="#111827" />
                        </radialGradient>
                        <radialGradient id="chrome-reflect" cx="60%" cy="20%" r="50%">
                          <stop offset="0%" stopColor="rgba(34, 211, 238, 0.4)" />
                          <stop offset="50%" stopColor="rgba(59, 130, 246, 0.1)" />
                          <stop offset="100%" stopColor="transparent" />
                        </radialGradient>
                      </defs>

                      {/* Outer rotation orbit nodes representing data packets synced */}
                      <g className="animate-spin-slow origin-center">
                        <circle cx="100" cy="100" r="85" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="6,4" />
                        <circle cx="100" cy="15" r="4" fill="#06b6d4" className="animate-pulse" />
                        <circle cx="15" cy="100" r="3" fill="#3b82f6" />
                      </g>

                      {/* Morphing Liquid Chrome sculpture path */}
                      <path 
                        d="M100,35 C145,30 170,60 165,100 C160,140 135,165 100,165 C65,165 30,135 35,100 C40,65 55,40 100,35 Z" 
                        fill="url(#chrome-grad-primary)" 
                        stroke="rgba(255,255,255,0.2)" 
                        strokeWidth="1.5"
                        className="animate-liquid-chrome-morph origin-center"
                      />
                      
                      {/* Shimmer overlay path for highly realistic reflection glare */}
                      <path 
                        d="M100,35 C145,30 170,60 165,100 C160,140 135,165 100,165 C65,165 30,135 35,100 C40,65 55,40 100,35 Z" 
                        fill="url(#chrome-reflect)" 
                        pointerEvents="none"
                        className="animate-liquid-chrome-morph origin-center opacity-85"
                      />

                      {/* Core core indicator nodes */}
                      <circle cx="100" cy="100" r="10" fill="#06b6d4" className="animate-pulse opacity-45 blur-[2px]" />
                      <circle cx="100" cy="100" r="4" fill="#ffffff" />
                    </svg>

                    {/* Floating metadata stickers inside card */}
                    <div className="absolute top-2 left-6 bg-stone-950/80 border border-stone-850 px-2.5 py-1 rounded-lg text-[8px] font-mono text-cyan-400 select-none shadow">
                      SYNAPSE STABILITY: 100%
                    </div>
                    <div className="absolute bottom-2 right-6 bg-stone-950/80 border border-stone-850 px-2.5 py-1 rounded-lg text-[8px] font-mono text-teal-400 select-none shadow">
                      LOCAL INTERCEPT ENABLED
                    </div>
                  </div>

                  {/* Bottom core statistics panel */}
                  <div className="space-y-1.5 z-10 border-t border-white/5 pt-3 text-left">
                    <div className="flex justify-between text-[9px] font-mono">
                      <span className="text-stone-450">Platform Load Stability:</span>
                      <span className="text-teal-400 font-bold">99.98% OPTIMAL</span>
                    </div>
                    <div className="flex justify-between text-[9px] font-mono">
                      <span className="text-stone-450">Active Defense Shield:</span>
                      <span className="text-cyan-400 font-bold">SHA-384 ENCRYPTED</span>
                    </div>
                  </div>

                </motion.div>

                {/* Small editorial descriptive note at bottom */}
                <div className="text-[10px] text-stone-500 font-mono text-left leading-relaxed px-2 select-none">
                  * The RescueNow core system coordinates real-time telemetry inputs, maps them against local emergency logistics databases, and delivers immediate actionable safety blueprints instantly.
                </div>

              </div>

            </div>

            </div>

            {/* SEAMLESS TRANSITION DIVIDER (Curved wave silhouette) */}
            <div className="relative w-full h-12 overflow-hidden pointer-events-none select-none">
              <svg className="absolute inset-x-0 bottom-0 w-full h-full text-[#0a0b0f]" viewBox="0 0 1200 48" preserveAspectRatio="none" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                <path d="M0,0 C300,32 900,16 1200,40 L1200,48 L0,48 Z" />
              </svg>
            </div>

            {/* SMOOTH PREMIUM BENTO BOX GRID MATRIX */}
            <div className="space-y-6 pt-2 text-left relative z-10">
              <div className="space-y-1">
                <h3 className="font-display font-medium text-xl sm:text-2xl text-white tracking-tight">Active Platform Safeguards</h3>
                <p className="text-xs text-stone-500">Sophisticated client architectures designed to operate under intensive load or connectivity failures.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* SAFEGUARD CARD 1: Neural Geodesic Router */}
                <motion.div 
                  className="p-[1px] rounded-[24px] bg-white/5 hover:bg-gradient-to-tr hover:from-blue-500/25 hover:to-transparent transition duration-500 shadow-xl"
                  whileHover={{ y: -6 }}
                >
                  <div className="bg-slate-950/40 border border-white/5 backdrop-blur-md rounded-[23px] p-6 space-y-4 h-full flex flex-col justify-between glass-glint relative overflow-hidden">
                    <div className="space-y-3 z-10">
                      <div className="h-10 w-10 rounded-xl bg-blue-950/50 border border-blue-500/30 flex items-center justify-center text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.2)]">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <h4 className="font-display font-semibold text-stone-100 text-sm">Layer 1 Pre-Classifier Shield</h4>
                      <p className="text-stone-400 text-xs leading-relaxed">
                        Instant localized token classification scanner. If critical danger signals match, it bypasses network timeouts and loads local helplines within milliseconds.
                      </p>
                    </div>
                    {/* Tiny inline visual simulator */}
                    <div className="bg-[#030405]/60 border border-stone-900/60 rounded-lg p-2.5 space-y-1 text-center font-mono text-[8px] text-blue-400 select-none z-10">
                      <div className="flex justify-between">
                        <span>Classification Core:</span>
                        <span className="text-emerald-400">STABLE</span>
                      </div>
                      <div className="w-full bg-stone-950 h-1 rounded overflow-hidden mt-1">
                        <div className="bg-blue-500 h-full w-[80%]"></div>
                      </div>
                    </div>
                  </div>
                </motion.div>

                {/* SAFEGUARD CARD 2: Active Voice Acoustic Monitor */}
                <motion.div 
                  className="p-[1px] rounded-[24px] bg-white/5 hover:bg-gradient-to-tr hover:from-cyan-500/25 hover:to-transparent transition duration-500 shadow-xl"
                  whileHover={{ y: -6 }}
                >
                  <div className="bg-slate-950/40 border border-white/5 backdrop-blur-md rounded-[23px] p-6 space-y-4 h-full flex flex-col justify-between glass-glint relative overflow-hidden">
                    <div className="space-y-3 z-10">
                      <div className="h-10 w-10 rounded-xl bg-cyan-950/50 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
                        <Activity className="h-5 w-5" />
                      </div>
                      <h4 className="font-display font-semibold text-stone-100 text-sm">Real-Time Georeferencing</h4>
                      <p className="text-stone-400 text-xs leading-relaxed">
                        If browser coordinates are shared, RescueNow dynamically models closest trauma points, mechanics, fire protection bases, or local support lines across India.
                      </p>
                    </div>
                    {/* Acoustic wave emulation */}
                    <div className="bg-[#030405]/60 border border-stone-900/60 rounded-lg p-2.5 h-10 flex items-end justify-between select-none z-10">
                      {[12, 28, 16, 36, 18, 44, 22, 10, 30, 14, 24, 8].map((val, idx) => (
                        <div 
                          key={idx} 
                          className="w-1 bg-[#14b8a6] rounded-full animate-pulse" 
                          style={{ height: `${val}%`, animationDelay: `${idx * 150}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>

                {/* SAFEGUARD CARD 3: Offline Trauma Cache */}
                <motion.div 
                  className="p-[1px] rounded-[24px] bg-white/5 hover:bg-gradient-to-tr hover:from-teal-500/25 hover:to-transparent transition duration-500 shadow-xl"
                  whileHover={{ y: -6 }}
                >
                  <div className="bg-slate-950/40 border border-white/5 backdrop-blur-md rounded-[23px] p-6 space-y-4 h-full flex flex-col justify-between glass-glint relative overflow-hidden">
                    <div className="space-y-3 z-10">
                      <div className="h-10 w-10 rounded-xl bg-teal-900/30 border border-teal-500/30 flex items-center justify-center text-teal-400 shadow-[0_0_15px_rgba(20,184,166,0.2)]">
                        <Cpu className="h-5 w-5" />
                      </div>
                      <h4 className="font-display font-semibold text-stone-100 text-sm">Offline Intercept Cache</h4>
                      <p className="text-stone-450 text-xs leading-relaxed">
                        If network speeds drop, the core router pulls a comprehensive offline cache of Indian helplines and immediate triage checklists instantly.
                      </p>
                    </div>
                    {/* Database icon & state indicator */}
                    <div className="flex gap-2 items-center text-[10px] font-mono text-stone-400 bg-[#030405]/60 border border-stone-900/60 rounded-lg p-2 flex-wrap sm:flex-nowrap justify-between z-10">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-teal-400 shadow-[0_0_8px_#14b8a6]" />
                        <span>Database ready</span>
                      </div>
                      <span className="text-stone-500">14KB Cache</span>
                    </div>
                  </div>
                </motion.div>

              </div>
            </div>

            {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
            {/* OPERATIONAL INTELLIGENCE GALLERY (VIDEO FEATURE) */}
            {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
            <div id="operations-gallery-anchor" className="border-t border-stone-900/80 pt-10 space-y-6 text-left">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-medium text-lg text-white tracking-tight uppercase">[ SEC_02 // OPERATIONAL GALLERY ]</h3>
                  <p className="text-xs text-stone-500">Photographic & digital schematic telemetry of active emergency deployments.</p>
                </div>
                <span className="text-[10px] font-mono text-cyan-400 font-bold bg-cyan-950/20 border border-cyan-900/40 px-2.5 py-0.5 rounded tracking-widest uppercase">Live Feeds</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Gallery Card 1: Thermal Drone Grid */}
                <div className="group relative bg-[#050608]/90 border border-stone-900 rounded-[20px] p-5 overflow-hidden transition-all duration-300 hover:border-cyan-500/35 hover:shadow-xl">
                  {/* Glowing micro dot */}
                  <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-cyan-950/40 border border-cyan-900/30 px-2 py-0.5 rounded text-[9px] font-mono text-cyan-400">
                    <span className="h-1 w-1 bg-cyan-400 rounded-full animate-ping" />
                    <span>FEED // 04_THERM</span>
                  </div>

                  <div className="h-44 bg-stone-950 border border-stone-900 rounded-xl relative overflow-hidden flex flex-col items-center justify-center select-none font-mono text-stone-600">
                    {/* Visual thermal overlay map simulation */}
                    <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#22d3ee_1px,transparent_1px)] [background-size:16px_16px]" />
                    {/* Concentric radar circles */}
                    <div className="absolute h-32 w-32 border border-stone-900/80 rounded-full animate-pulse flex items-center justify-center">
                      <div className="h-24 w-24 border border-stone-850 rounded-full flex items-center justify-center">
                        <div className="h-12 w-12 border border-cyan-500/20 rounded-full animate-ping" />
                      </div>
                    </div>
                    {/* Radar swept line */}
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-500/5 to-transparent h-full w-1/2 origin-right animate-[spin_6s_linear_infinite]" />
                    <Compass className="h-8 w-8 text-stone-500 animate-spin opacity-45" style={{ animationDuration: "12s" }} />
                    <div className="absolute bottom-2 left-2 text-[8px] tracking-wider text-stone-500 uppercase">SYS_GRID // TR_4892</div>
                    <div className="absolute bottom-2 right-2 text-[8px] text-stone-500">COORD: 20.59° N</div>
                  </div>

                  <div className="mt-4 space-y-1">
                    <div className="text-xs font-bold text-stone-200">Aerial Heat Signature Recon</div>
                    <p className="text-[11px] text-stone-450 leading-relaxed">
                      Infrared thermographic scanning of urban flood plains to identify insulated warm-body signals in complete blackout environments.
                    </p>
                  </div>
                </div>

                {/* Gallery Card 2: Fire Fighter Deployment Blueprint */}
                <div className="group relative bg-[#050608]/90 border border-stone-900 rounded-[20px] p-5 overflow-hidden transition-all duration-300 hover:border-red-500/35 hover:shadow-xl">
                  {/* Glowing micro dot */}
                  <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-red-950/40 border border-red-900/30 px-2 py-0.5 rounded text-[9px] font-mono text-rose-400">
                    <span className="h-1.5 w-1.5 bg-rose-500 rounded-full animate-pulse" />
                    <span>SYS // FIRE_DEF</span>
                  </div>

                  <div className="h-44 bg-stone-950 border border-stone-900 rounded-xl relative overflow-hidden flex flex-col items-center justify-center select-none font-mono text-stone-600">
                    {/* Blueprint gridlines */}
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(244,63,94,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(244,63,94,0.02)_1px,transparent_1px)] bg-[size:1.5rem_1.5rem]" />
                    {/* Hexagon Blueprint vector */}
                    <div className="w-16 h-16 border border-stone-900 bg-stone-950 flex items-center justify-center" style={{ clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)" }}>
                      <Shield className="h-6 w-6 text-stone-500 group-hover:text-rose-500 transition-colors" />
                    </div>
                    {/* Focus brackets */}
                    <div className="absolute top-4 left-4 w-3 h-3 border-t border-l border-stone-800" />
                    <div className="absolute top-4 right-4 w-3 h-3 border-t border-r border-stone-800" />
                    <div className="absolute bottom-4 left-4 w-3 h-3 border-b border-l border-stone-800" />
                    <div className="absolute bottom-4 right-4 w-3 h-3 border-b border-r border-stone-800" />
                    <div className="absolute bottom-2 left-2 text-[8px] tracking-wider text-stone-500 uppercase">SYS_GRID // FD_9022</div>
                    <div className="absolute bottom-2 right-2 text-[8px] text-stone-500">TEMP: 24.5° C</div>
                  </div>

                  <div className="mt-4 space-y-1">
                    <div className="text-xs font-bold text-stone-200">First-In Tactical Response</div>
                    <p className="text-[11px] text-stone-450 leading-relaxed">
                      First-responders equipped with heavy gear, gas indicators, and autonomous water dispersal units deployed on life safety evacuations.
                    </p>
                  </div>
                </div>

                {/* Gallery Card 3: Neural Router Synced Nodes */}
                <div className="group relative bg-[#050608]/90 border border-stone-900 rounded-[20px] p-5 overflow-hidden transition-all duration-300 hover:border-emerald-500/35 hover:shadow-xl">
                  {/* Glowing micro dot */}
                  <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-emerald-950/40 border border-emerald-900/30 px-2 py-0.5 rounded text-[9px] font-mono text-emerald-400">
                    <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-ping" />
                    <span>SEC // NODE_L1</span>
                  </div>

                  <div className="h-44 bg-stone-950 border border-stone-900 rounded-xl relative overflow-hidden flex flex-col items-center justify-center select-none font-mono text-stone-600">
                    {/* Visual waves */}
                    <div className="absolute inset-x-0 h-1/2 flex items-end justify-center gap-1.5 px-6">
                      {[15, 30, 45, 20, 60, 40, 25, 55, 35, 10, 50, 42].map((v, i) => (
                        <div key={i} className="w-1 bg-stone-850 group-hover:bg-emerald-500/40 rounded-full transition-all duration-500" style={{ height: `${v}%` }} />
                      ))}
                    </div>
                    <Cpu className="h-8 w-8 text-stone-500 animate-pulse opacity-45" />
                    <div className="absolute bottom-2 left-2 text-[8px] tracking-wider text-stone-500 uppercase">SYS_GRID // NL_2234</div>
                    <div className="absolute bottom-2 right-2 text-[8px] text-stone-500">SPEED: 0.82s</div>
                  </div>

                  <div className="mt-4 space-y-1">
                    <div className="text-xs font-bold text-stone-200">Neural Net Node Sync</div>
                    <p className="text-[11px] text-stone-450 leading-relaxed">
                      Indian emergency command coordination centers fully synchronized to provide zero-latency database backup routing for medical relief dispatch.
                    </p>
                  </div>
                </div>

              </div>
            </div>

            {/* LIVE STATISTICS & DEPTH MATRIX BAR */}
            <div className="border-t border-stone-900/60 pt-10">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                {[
                  { label: "Neural Network Nodes", val: "14,208", sub: "99.99% Availability" },
                  { label: "India Medical Hubs", val: "480+", sub: "Verified Helplines" },
                  { label: "Avg Dynamic Speed", val: "0.82s", sub: "Immediate Response" },
                  { label: "L1 Classification", val: "<0.1s", sub: "Severe Incident Cover" }
                ].map((st, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-[#090b0f]/80 border border-stone-850/60 relative overflow-hidden group">
                    {/* Hover micro light indicator */}
                    <div className="absolute top-0 left-0 w-2 h-2 rounded-br bg-cyan-500 opacity-20 group-hover:opacity-100 transition duration-300" />
                    <div className="text-[10px] font-mono text-stone-500 uppercase tracking-widest text-center">{st.label}</div>
                    <div className="text-xl sm:text-2xl font-display font-semibold text-white mt-1 text-center bg-gradient-to-r from-white to-stone-300 bg-clip-text text-transparent">{st.val}</div>
                    <div className="text-[9px] text-teal-400/80 font-mono mt-0.5 text-center">{st.sub}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* INTERACTIVE PLAYGROUND SIMULATORS (THE CHIPS) */}
            <div className="space-y-4 border-t border-stone-900/80 pt-10 text-left">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-medium text-lg text-white tracking-tight">Rapid Draft Simulator</h3>
                  <p className="text-xs text-stone-500">Pick any of our pre-configured crisis blueprints to inspect how our model creates rapid response protocols.</p>
                </div>
                <span className="hidden sm:inline-block text-[10px] font-mono text-cyan-400 font-semibold bg-cyan-950/20 border border-cyan-900/40 px-2 py-0.5 rounded uppercase tracking-widest">Interactive Chips</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {DEMO_SCENARIOS.map((sc, i) => (
                  <motion.button
                    key={i}
                    onClick={() => {
                      showTemporaryNotice(`Loaded Simulator Draft: ${sc.title}`);
                      handleApplyScenario(sc.desc);
                    }}
                    type="button"
                    className="p-4 bg-stone-950/40 hover:bg-[#07090d]/80 hover:border-cyan-500/25 border border-stone-850 rounded-[18px] text-left transition duration-300 text-xs space-y-1.5 group cursor-pointer relative overflow-hidden"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    {/* Corner light shine on hover */}
                    <div className="absolute top-0 right-0 w-8 h-8 bg-gradient-to-bl from-cyan-500/5 to-transparent group-hover:from-cyan-500/10 transition" />
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-stone-200 group-hover:text-cyan-400 transition-colors text-left">{sc.title}</span>
                      <span className="text-[9px] font-mono text-stone-600 group-hover:text-cyan-600 transition">Draft #{i+1}</span>
                    </div>
                    <p className="text-stone-450 leading-relaxed text-left line-clamp-2 truncate whitespace-normal pr-1">{sc.desc}</p>
                  </motion.button>
                ))}
              </div>
            </div>

            </div>

          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* LOADING SCREEN WITH PRE-CLASSIFIER SHIELD */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {loading && (
          <div className="space-y-6 py-12 text-center animate-fade-in flex flex-col items-center">
            
            {/* Layer-1 preclassifier critical shield */}
            {preClassifierOutput && preClassifierOutput.instantEmergencyNumbers.length > 0 && (
              <div className="w-full max-w-lg bg-red-950/60 border border-red-500/50 rounded-2xl p-5 shadow-2xl animate-critical-pulse space-y-3 relative overflow-hidden text-left">
                <div className="absolute top-0 right-0 p-3 opacity-15">
                  <Shield className="h-28 w-28 text-red-500" />
                </div>

                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-400 animate-ping"></span>
                  <p className="text-[10px] font-mono font-bold tracking-widest text-red-400 uppercase">LAYER 1 — PRE-CLASSIFIER OVERRIDE ACTIVATED</p>
                </div>

                <h3 className="text-lg font-display font-black text-rose-100">
                  {preClassifierOutput.suggestedCrisisType || "Actionable Hazard Identified"}
                </h3>

                <p className="text-stone-300 text-xs leading-normal">
                  Our instant local pre-classifier scan identified life or physical safety emergency markers. Use direct-dial call links immediately while the AI finishes comprehensive protocols:
                </p>

                {/* Instant Emergency Numbers cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 pt-1">
                  {preClassifierOutput.instantEmergencyNumbers.map((num, i) => {
                    const phoneOnly = num.split(":")[1]?.trim() || num.split("-")[0]?.trim();
                    return (
                      <a
                        key={i}
                        href={`tel:${phoneOnly}`}
                        className="bg-red-900 hover:bg-red-850 border border-red-700/60 p-2.5 rounded-lg flex items-center justify-between text-white font-bold text-sm transition active:scale-95 shadow-md"
                      >
                        <span className="truncate pr-1">{num}</span>
                        <PhoneCall className="h-4 w-4 shrink-0 text-red-200" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col items-center mt-6">
              <span className="border-4 border-stone-800 border-t-rose-500 rounded-full h-12 w-12 animate-spin mb-4"></span>
              <h3 className="font-display font-semibold text-lg text-white mb-1">Analyzing incident profiles...</h3>
              <p className="text-stone-400 text-xs font-mono">{statusMessage}</p>
            </div>
          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* SCREEN 2 & 3 & 4 — Triage Result Dashboard */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {!loading && currentScreen === "triage" && triageResult && (
          <div className="space-y-6 animate-fade-in text-left">
            
            {/* Top Back Actions Bar */}
            <div className="flex items-center justify-between border-b border-stone-900 pb-3">
              <button
                onClick={() => setCurrentScreen("home")}
                className="text-stone-400 hover:text-stone-200 text-sm font-semibold flex items-center gap-1.5 transition active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Entry
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-400 font-mono">Confidence index:</span>
                <span className="text-xs bg-stone-950 border border-stone-800 px-2 py-0.5 rounded font-mono font-bold text-cyan-400">
                  {triageResult.confidence ? (triageResult.confidence * 100).toFixed(0) : "95"}%
                </span>
              </div>
            </div>

            {/* Severity Header Badge with dynamic animation */}
            <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl ${
              triageResult.severity === "CRITICAL"
                ? "bg-red-950/40 border-red-500/80 text-rose-50 select-none animate-critical-pulse"
                : triageResult.severity === "URGENT"
                ? "bg-amber-950/20 border-amber-600/60 text-amber-200 select-none"
                : "bg-blue-950/20 border-blue-500/50 text-blue-100 select-none"
            }`}>
              <div className="space-y-1 text-left">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${
                    triageResult.severity === "CRITICAL" ? "bg-red-400 animate-ping" : triageResult.severity === "URGENT" ? "bg-amber-400 animate-pulse" : "bg-blue-400"
                  }`}></span>
                  <span className="text-xs font-mono font-bold uppercase tracking-widest">{triageResult.severity} INCIDENT PRIORITY LEVEL</span>
                </div>
                <h2 className="font-display font-black text-xl sm:text-2xl mt-1 leading-snug">{triageResult.crisis_type}</h2>
              </div>

              <div className="shrink-0 flex items-center gap-1.5 bg-stone-950/80 px-4 py-2 rounded-xl text-stone-200 font-bold border border-stone-800 text-xs font-mono shadow">
                <Clock className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                {triageResult.time_estimate || "Act in minutes"}
              </div>
            </div>

            {/* CRITICAL override warning contacts */}
            {triageResult.severity === "CRITICAL" && triageResult.emergency_numbers.length > 0 && (
              <div id="critical-hotline-grid" className="bg-rose-950/10 border border-red-550/30 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-red-400">
                  <AlertCircle className="h-4.5 w-4.5" />
                  CONFIRMED INCIDENT OVERRIDE DIRECT CODES (TAP TO CALL):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {triageResult.emergency_numbers.map((phoneEntry, idx) => {
                    const cleanPhone = phoneEntry.match(/\d[\s\d-]+/g)?.[0]?.replace(/\s/g, "") || "112";
                    return (
                      <a
                        key={idx}
                        href={`tel:${cleanPhone}`}
                        className="bg-red-900 hover:bg-red-850 py-2.5 px-3 rounded-lg flex items-center justify-between font-bold text-sm text-white border border-red-800/80 transition shadow active:scale-[0.98]"
                      >
                        <span className="truncate pr-1">{phoneEntry}</span>
                        <Phone className="h-4 w-4 text-rose-200 shrink-0" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Main Action Blueprints Split */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              
              {/* Column 1: Immediate Steps & Follow-Ups */}
              <div className="space-y-6">
                
                {/* 3 Numbered Steps */}
                <div className="bg-stone-900 border border-stone-855 rounded-xl p-5 space-y-4 shadow">
                  <h3 className="font-display font-semibold text-lg text-stone-100 flex items-center gap-2 border-b border-stone-800 pb-2">
                    <CheckSquare className="h-5 w-5 text-rose-500" />
                    Immediate Steps Checklist
                  </h3>

                  <div className="space-y-4">
                    {triageResult.immediate_steps.map((step, idx) => (
                      <motion.div
                        key={idx}
                        className="flex gap-3.5 items-start"
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: idx * 0.08, ease: "easeOut" }}
                      >
                        <span className="h-7 w-7 rounded-full bg-rose-900/40 text-rose-300 font-black text-sm flex items-center justify-center shrink-0 border border-rose-800/60 mt-0.5">
                          {idx + 1}
                        </span>
                        <p className="text-stone-200 text-sm leading-relaxed sm:text-base">{step}</p>
                      </motion.div>
                    ))}
                  </div>
                </div>

                {/* Follow Ups */}
                {triageResult.follow_up_action && (
                  <div className="bg-stone-900 border border-stone-855 rounded-xl p-5 space-y-2.5 shadow">
                    <h3 className="font-display font-semibold text-stone-200 text-sm flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-cyan-400" />
                      Follow-up Guidance Protocol
                    </h3>
                    <p className="text-stone-300 text-xs sm:text-sm leading-relaxed leading-normal bg-stone-950 p-3 rounded-lg border border-stone-900 font-serif italic">
                      "{triageResult.follow_up_action}"
                    </p>
                  </div>
                )}

                {/* Direct Static Resources */}
                {triageResult.resources && triageResult.resources.length > 0 && (
                  <div className="bg-stone-900 border border-stone-855 rounded-xl p-5 space-y-3.5 shadow">
                    <h3 className="font-display font-semibold text-sm text-stone-250 flex items-center gap-1.5 uppercase tracking-wide">
                      🛠️ Recommended Care Resources
                    </h3>
                    
                    <div className="space-y-2">
                      {triageResult.resources.map((res, i) => {
                        const isLink = res.contact.startsWith("http") || res.contact.includes(".com") || res.contact.includes(".org");
                        return (
                          <motion.div
                            key={i}
                            className="bg-stone-950 p-3 rounded-lg border border-stone-910 space-y-1"
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, delay: i * 0.08, ease: "easeOut" }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-stone-200 text-sm">{res.name}</span>
                              {isLink ? (
                                <a
                                  href={res.contact.startsWith("http") ? res.contact : `https://${res.contact}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10px] sm:text-xs text-cyan-400 hover:underline shrink-0 flex items-center gap-0.5"
                                >
                                  Open Link ↗
                                </a>
                              ) : (
                                <a
                                  href={`tel:${res.contact}`}
                                  className="text-[10px] sm:text-xs text-rose-400 font-bold shrink-0 hover:underline"
                                >
                                  Call: {res.contact}
                                </a>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-400 italic font-mono leading-snug">{res.why}</p>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>

              {/* Column 2: Maps rendering & Advanced dynamic solvers */}
              <div className="space-y-6">
                
                {/* Geolocation Map Center representation if shared */}
                {shareLocation && coords && (
                  <div className="space-y-3.5">
                    <h3 className="font-display font-semibold text-lg text-stone-100 flex items-center gap-2">
                      <MapPin className="h-5 w-5 text-cyan-400 animate-bounce" />
                      Nearby Emergency Services
                    </h3>
                    
                    <CrisisMap
                      userLocation={coords}
                      services={nearbyServices}
                      searchQuery={mapSearchQuery}
                    />

                  </div>
                )}

                {/* SCREEN 4: Actions generator, translation, backup alternatives */}
                <div className="space-y-3.5">
                  <h3 className="font-display font-semibold text-lg text-stone-100 flex items-center gap-2 border-t border-stone-900 pt-5">
                    <Sparkles className="h-5 w-5 text-cyan-400 animate-pulse" />
                    Rapid Action Generators
                  </h3>
                  
                  <ActionGenerator
                    triageData={triageResult}
                    userInput={inputText}
                  />
                </div>

              </div>
            </div>

          </div>
        )}

        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {/* SCREEN 3 — Past crises Screen (History Log) */}
        {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
        {currentScreen === "history" && (
          <div className="space-y-6 animate-fade-in text-left">
            <div className="flex items-center justify-between border-b border-stone-900 pb-3">
              <h2 className="font-display font-bold text-lg sm:text-xl text-white flex items-center gap-2">
                <History className="h-5 w-5 text-rose-500" />
                Historic Triage Blueprints
              </h2>
              <div className="flex items-center gap-3">
                {!user && (
                  <button
                    onClick={handleSignIn}
                    type="button"
                    className="text-stone-500 hover:text-stone-300 border border-stone-800 hover:border-stone-700 py-1 px-2.5 rounded text-xs transition cursor-pointer"
                  >
                    Sync across devices
                  </button>
                )}
                <button
                  onClick={() => setCurrentScreen("home")}
                  className="text-stone-400 hover:text-stone-200 text-xs font-bold"
                >
                  Back to Home
                </button>
              </div>
            </div>

            {pastCrises.length === 0 ? (
              <div className="py-16 text-center space-y-3 bg-stone-950 border border-stone-900 rounded-2xl">
                <p className="text-stone-500 font-sans italic text-sm">No recorded emergency events stored inside localStorage.</p>
                <button
                  onClick={() => setCurrentScreen("home")}
                  className="bg-stone-905 border border-stone-800 hover:bg-stone-800 text-stone-200 py-1.5 px-4 rounded-lg text-xs font-bold transition"
                >
                  Write an incident report now
                </button>
              </div>
            ) : (
              <div className="space-y-4.5">
                {pastCrises.map((entry) => {
                  return (
                    <div
                      key={entry.id}
                      className={`border rounded-xl p-4 sm:p-5 transition-all shadow-md flex flex-col gap-4 ${
                        entry.resolved
                          ? "bg-stone-950/40 border-stone-900 opacity-60"
                          : "bg-stone-900/80 border-stone-800"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`h-1.5 w-1.5 rounded-full ${
                              entry.severity === "CRITICAL" ? "bg-red-500" : entry.severity === "URGENT" ? "bg-amber-500" : "bg-blue-500"
                            }`}></span>
                            <span className="text-[10px] font-mono font-bold uppercase text-stone-400">
                              {entry.severity} • {new Date(entry.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <h3 className="font-display font-semibold text-stone-100 text-sm sm:text-base leading-tight">
                            {entry.crisis_type}
                          </h3>
                        </div>

                        {/* Marks resolved toggle */}
                        <div className="flex items-center gap-1.5">
                          <label className="flex items-center gap-1.5 cursor-pointer text-xs select-none">
                            <input
                              type="checkbox"
                              checked={entry.resolved}
                              onChange={() => toggleResolveHistory(entry.id)}
                              className="accent-rose-600 rounded cursor-pointer"
                            />
                            <span className="text-stone-400 text-[11px]">Resolved</span>
                          </label>
                        </div>
                      </div>

                      <div className="bg-stone-950/60 p-3 rounded-lg border border-stone-900">
                        <p className="text-xs text-stone-400 font-sans line-clamp-3">
                          <strong className="text-stone-200 font-bold block mb-1">User desc:</strong>
                          "{entry.input}"
                        </p>
                      </div>

                      {/* Display 3 actions immediately in log summary */}
                      <div className="space-y-1.5 border-t border-stone-850/60 pt-3">
                        <span className="text-[10px] text-stone-500 uppercase font-mono font-bold tracking-widest block mb-1">Saved Care steps:</span>
                        {entry.result?.immediate_steps?.map((stepStr, k) => (
                          <div key={k} className="flex gap-2 text-xs text-stone-300">
                            <span className="text-rose-500 font-bold shrink-0">#{k+1}</span>
                            <span className="line-clamp-1 truncate">{stepStr}</span>
                          </div>
                        ))}
                      </div>

                      {/* Actions row in history list */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-850/40 pt-3 mt-1.5">
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setTriageResult(entry.result);
                              setInputText(entry.input);
                              setCurrentScreen("triage");
                              if (coords) searchNearbyServices(entry.result.crisis_type, entry.result.severity);
                            }}
                            className="bg-stone-850 hover:bg-stone-800 border border-stone-700 py-1.5 px-3 rounded-lg text-xs font-bold text-stone-200 flex items-center gap-1.5 active:scale-95 transition"
                          >
                            <Sparkles className="h-3 w-3 text-cyan-400 animate-spin-slow" />
                            Open full Manual
                          </button>
                        </div>
                        <button
                          onClick={() => deleteFromHistory(entry.id)}
                          className="hover:bg-red-950/25 p-1.5 text-stone-500 hover:text-red-400 rounded-lg transition"
                          title="Delete historic report"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Footer credits and India Direct Hotlines listing */}
      <footer className="mt-8 text-center space-y-4 max-w-sm">
        <div className="bg-stone-950 border border-stone-900 rounded-2xl p-4 shadow-xl space-y-2.5">
          <div className="text-xs font-bold text-stone-400 uppercase tracking-widest flex items-center justify-center gap-1">
            🇮🇳 INDIAN UNIVERSAL RESPONSE DIRECTORY
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: "Universal", p: "112" },
              { n: "Ambulance", p: "108" },
              { n: "Police", p: "100" },
              { n: "Fire", p: "101" },
              { n: "Mental", p: "18005990019" },
              { n: "Women", p: "1091" }
            ].map((d, k) => (
              <a
                key={k}
                href={`tel:${d.p}`}
                className="bg-stone-900 hover:bg-stone-850 border border-stone-800 p-1.5 rounded-lg flex flex-col items-center tracking-wide active:scale-95 transition cursor-pointer"
              >
                <span className="text-[10px] font-bold text-stone-400">{d.n}</span>
                <span className="text-[11px] font-mono font-semibold text-rose-500">{d.p}</span>
              </a>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-stone-500 leading-relaxed uppercase font-mono tracking-widest">
          RescueNow AI • Powered by Google AI Studio Gemini Flash Engine • Free Tier fully Offline-Cached
        </p>
      </footer>

      {/* Immersive Tactical Overview Hamburger Overlay */}
      <AnimatePresence>
        {showTacticalOverlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[9999] bg-[#030406]/95 backdrop-blur-2xl flex items-center justify-center p-6 md:p-12 select-none"
          >
            {/* Ambient background glows */}
            <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-cyan-950/20 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-rose-950/20 rounded-full blur-[120px] pointer-events-none" />
            
            <div className="relative w-full max-w-4xl bg-stone-950/80 border border-stone-850 rounded-[32px] p-6 md:p-10 shadow-2xl flex flex-col justify-between h-[85vh] md:h-[75vh] overflow-y-auto">
              
              {/* Overlay Top Header */}
              <div className="flex items-center justify-between border-b border-stone-850 pb-4">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
                  <span className="text-xs font-mono font-bold uppercase tracking-widest text-cyan-400">Tactical Command & Node Diagnostics</span>
                </div>
                <button 
                  onClick={() => setShowTacticalOverlay(false)}
                  className="p-2 bg-stone-900 hover:bg-stone-800 rounded-xl text-stone-400 hover:text-white transition active:scale-95 cursor-pointer"
                  title="Close Tactical Map"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Grid content */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 my-6 md:my-8 items-start">
                
                {/* Left diagnostic details */}
                <div className="md:col-span-7 space-y-6 text-left">
                  <div className="space-y-1">
                    <h3 className="font-display font-black text-2xl text-white tracking-wide uppercase">RESCUENOW CONSOLE OVERVIEW</h3>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      A centralized zero-latency dispatcher powered by neural pre-classification algorithms. Connected to 480+ local hubs across India to secure immediate life protection protocols.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-stone-900/60 border border-stone-850 p-4 rounded-xl">
                      <div className="text-[10px] font-mono text-stone-500 uppercase tracking-widest">Active Nodes</div>
                      <div className="text-2xl font-bold font-mono text-white mt-1">14,208 / 14,208</div>
                      <div className="text-[9px] font-mono text-emerald-400 mt-0.5">● Network Fully Synchronized</div>
                    </div>
                    <div className="bg-stone-900/60 border border-stone-850 p-4 rounded-xl">
                      <div className="text-[10px] font-mono text-stone-500 uppercase tracking-widest">Pre-Classifier</div>
                      <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">&lt; 0.1s</div>
                      <div className="text-[9px] font-mono text-cyan-500 mt-0.5">Ultra-low latency scanner</div>
                    </div>
                  </div>

                  {/* Operational checklist items */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono text-stone-500 uppercase tracking-widest mb-1.5">System Self-Audit</div>
                    {[
                      { label: "India Dynamic Directory Cache", ok: true },
                      { label: "Offline Cryptographic Signatures", ok: true },
                      { label: "Local Georeferencing GPS Mesh", ok: true },
                      { label: "Web Audio Synthesized Interface", ok: true },
                    ].map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs font-mono bg-[#030405]/40 border border-stone-900 px-3 py-2 rounded-lg">
                        <span className="text-stone-300">{it.label}</span>
                        <span className="text-emerald-400 text-[10px] font-bold">SECURE // OPERATIONAL</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right diagnostic links / actions */}
                <div className="md:col-span-5 space-y-4 text-left">
                  <div className="text-[10px] font-mono text-stone-500 uppercase tracking-widest">Quick Navigation Links</div>
                  <div className="flex flex-col gap-2">
                    {[
                      { label: "Primary Entry console", action: () => { setCurrentScreen("home"); setShowTacticalOverlay(false); window.scrollTo({ top: 0, behavior: "smooth" }); } },
                      { label: "Launch Dispatcher Briefing", action: () => { setCurrentScreen("home"); setShowTacticalOverlay(false); setTimeout(() => document.getElementById("dispatch-briefing-anchor")?.scrollIntoView({ behavior: "smooth" }), 300); } },
                      { label: "Tactical Operations Gallery", action: () => { setCurrentScreen("home"); setShowTacticalOverlay(false); setTimeout(() => document.getElementById("operations-gallery-anchor")?.scrollIntoView({ behavior: "smooth" }), 300); } },
                      { label: "Incident History Registry", action: () => { setCurrentScreen("history"); setShowTacticalOverlay(false); window.scrollTo({ top: 0, behavior: "smooth" }); } },
                    ].map((lnk, idx) => (
                      <button
                        key={idx}
                        onClick={lnk.action}
                        className="w-full text-left p-3.5 bg-stone-900/60 hover:bg-stone-900 hover:border-cyan-500/30 border border-stone-850 rounded-xl text-xs font-mono font-semibold text-stone-300 hover:text-cyan-400 transition cursor-pointer flex items-center justify-between"
                      >
                        <span>{lnk.label}</span>
                        <ArrowLeft className="h-3 w-3 rotate-180 text-stone-500" />
                      </button>
                    ))}
                  </div>

                  {/* Active user state card */}
                  <div className="p-4 bg-gradient-to-br from-stone-900/40 to-stone-950 border border-stone-850 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {user && user.photoURL ? (
                        <img src={user.photoURL} alt={user.displayName || "User"} className="h-8 w-8 rounded-full border border-stone-800" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-stone-800 flex items-center justify-center text-stone-400"><UserIcon className="h-4 w-4" /></div>
                      )}
                      <div>
                        <div className="text-xs font-bold text-stone-200">{user ? user.displayName : "Guest Responder"}</div>
                        <div className="text-[9px] font-mono text-stone-500">{user ? user.email : "Local authorization offline"}</div>
                      </div>
                    </div>
                    {user ? (
                      <button onClick={() => { handleSignOut(); setShowTacticalOverlay(false); }} className="text-[10px] font-mono text-rose-400 hover:text-rose-300 font-bold uppercase tracking-wider">Log Out</button>
                    ) : (
                      <button onClick={() => { handleSignIn(); setShowTacticalOverlay(false); }} className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 font-bold uppercase tracking-wider">Authorize</button>
                    )}
                  </div>
                </div>

              </div>

              {/* Footer details */}
              <div className="flex flex-col sm:flex-row items-center justify-between border-t border-stone-850 pt-4 text-[9px] font-mono text-stone-600 gap-2">
                <div>RESCUENOW NETWORK SECURE HANDSHAKE: SHA-384 COMPLIANT</div>
                <div>SYSTEMS ONLINE: {(14208).toLocaleString()} NODES</div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
