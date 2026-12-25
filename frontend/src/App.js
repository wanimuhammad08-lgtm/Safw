import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect, useRef } from "react";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { Layout } from "@/components/Layout";
import { AIProvider } from "@/context/AIContext";
import { AuthProvider } from "@/context/AuthContext";
import { API, phonePreview } from "@/lib/api";

import { lazy, Suspense } from "react";

// Lazy-loaded routes for strict code-splitting & minimal initial bundle (<200 kB gzip)
const Home = lazy(() => import("@/pages/Home"));
const Ask = lazy(() => import("@/pages/Ask"));
const Quran = lazy(() => import("@/pages/Quran"));
const SurahReader = lazy(() => import("@/pages/SurahReader"));
const Hadith = lazy(() => import("@/pages/Hadith"));
const Duas = lazy(() => import("@/pages/Duas"));
const DuaCategory = lazy(() => import("@/pages/DuaCategory"));
const Bookmarks = lazy(() => import("@/pages/Bookmarks"));
const PrayerTimes = lazy(() => import("@/pages/PrayerTimes"));
const MonthlyTimetable = lazy(() => import("@/pages/MonthlyTimetable"));
const More = lazy(() => import("@/pages/More"));
const TasbihCounter = lazy(() => import("@/pages/TasbihCounter"));
const IslamicCalendar = lazy(() => import("@/pages/IslamicCalendar"));
const NamesOfAllah = lazy(() => import("@/pages/NamesOfAllah"));
const QiblaDirection = lazy(() => import("@/pages/QiblaDirection"));
const MenstrualGuide = lazy(() => import("@/pages/MenstrualGuide"));
const HajjGuide = lazy(() => import("@/pages/HajjGuide"));
const UmrahGuide = lazy(() => import("@/pages/UmrahGuide"));
const DateConverter = lazy(() => import("@/pages/DateConverter"));
const ZakatCalculator = lazy(() => import("@/pages/ZakatCalculator"));
const AppSettings = lazy(() => import("@/pages/AppSettings"));
const Help = lazy(() => import("@/pages/Help"));
const UserProfile = lazy(() => import("@/pages/UserProfile"));
const AdminDashboard = lazy(() => import("@/pages/AdminDashboard"));

function ServerWakeup() {
  const toastId = useRef(null);
  const isLocalhost = ["localhost", "127.0.0.1"].includes(window.location.hostname);

  useEffect(() => {
    // On localhost the server is always running — skip the wakeup ping
    if (isLocalhost || phonePreview) return;

    // Check if server was recently confirmed alive (within 14 minutes)
    const lastAlive = parseInt(sessionStorage.getItem("dg_server_alive") || "0");
    if (Date.now() - lastAlive < 14 * 60 * 1000) return; // Server was alive recently

    let timer;
    let done = false;

    // Only show toast after 8 seconds (most requests finish faster)
    timer = setTimeout(() => {
      if (!done) {
        toastId.current = "server-wake";
        toast.loading(
          "Loading content… Please wait a moment.",
          { duration: Infinity, id: "server-wake" }
        );
      }
    }, 8000);

    // Ping /api/ to wake the server — with retry
    const ping = (attempt = 0) => {
      fetch(`${API}/`, { method: "GET" })
        .then((r) => {
          if (r.ok) {
            done = true;
            clearTimeout(timer);
            sessionStorage.setItem("dg_server_alive", String(Date.now()));
            if (toastId.current) {
              toast.success("Connected!", { id: "server-wake", duration: 1500 });
              toastId.current = null;
            }
          } else if (attempt < 2) {
            setTimeout(() => ping(attempt + 1), 5000);
          }
        })
        .catch(() => {
          if (attempt < 2) {
            setTimeout(() => ping(attempt + 1), 5000);
          } else {
            done = true;
            clearTimeout(timer);
            if (toastId.current) {
              toast.error("Server is starting up. Content will load shortly.", {
                id: "server-wake",
                duration: 5000,
              });
              toastId.current = null;
            }
          }
        });
    };
    ping();

    // Keep-alive: ping every 14 minutes to prevent Render from sleeping
    const keepAlive = setInterval(() => {
      fetch(`${API}/`, { method: "GET" })
        .then(() => sessionStorage.setItem("dg_server_alive", String(Date.now())))
        .catch(() => {});
    }, 14 * 60 * 1000);

    return () => { clearTimeout(timer); clearInterval(keepAlive); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PageFallback() {
  return (
    <div className="flex items-center justify-center min-h-[50vh] py-12">
      <div className="w-8 h-8 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
    </div>
  );
}

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <AIProvider>
            <ScrollToTop />
            <ServerWakeup />
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/ask" element={<Ask />} />
                  <Route path="/quran" element={<Quran />} />
                  <Route path="/quran/:number" element={<SurahReader />} />
                  <Route path="/hadith" element={<Hadith />} />
                  <Route path="/duas" element={<Duas />} />
                  <Route path="/duas/topic/:topicId" element={<DuaCategory />} />
                  <Route path="/bookmarks" element={<Bookmarks />} />
                  <Route path="/prayer-times" element={<PrayerTimes />} />
                  <Route path="/prayer-times/monthly" element={<MonthlyTimetable />} />
                  <Route path="/more" element={<More />} />
                  <Route path="/more/qibla" element={<QiblaDirection />} />
                  <Route path="/more/calendar" element={<IslamicCalendar />} />
                  <Route path="/more/names-of-allah" element={<NamesOfAllah />} />
                  <Route path="/more/menstrual-guide" element={<MenstrualGuide />} />
                  <Route path="/more/hajj-guide" element={<HajjGuide />} />
                  <Route path="/more/umrah-guide" element={<UmrahGuide />} />
                  <Route path="/more/date-converter" element={<DateConverter />} />
                  <Route path="/more/zakat" element={<ZakatCalculator />} />
                  <Route path="/more/settings" element={<AppSettings />} />
                  <Route path="/more/help" element={<Help />} />
                  <Route path="/more/profile" element={<UserProfile />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                </Route>
                {/* Tasbih is fullscreen, no layout */}
                <Route path="/more/tasbih" element={<TasbihCounter />} />
              </Routes>
            </Suspense>
          </AIProvider>
        </BrowserRouter>
      </AuthProvider>
      <Toaster richColors position="top-center" />
    </div>
  );
}

export default App;
