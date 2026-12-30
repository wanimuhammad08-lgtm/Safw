import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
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
const QuranStudy = lazy(() => import("@/pages/QuranStudy"));
const QuranListening = lazy(() => import("@/pages/QuranListening"));
const QuranLearn = lazy(() => import("@/pages/QuranLearn"));
const QuranPractice = lazy(() => import("@/pages/QuranPractice"));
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
  useEffect(() => {
    if (phonePreview || ["localhost", "127.0.0.1"].includes(window.location.hostname)) return;

    let cancelled = false;
    let loading = false;
    let retry;
    let request;
    const id = "server-wake";
    const notice = setTimeout(() => {
      loading = true;
      toast.loading("Connecting to Safw…", { duration: Infinity, id });
    }, 8000);

    async function connect(attempt) {
      request = new AbortController();
      const deadline = setTimeout(() => request.abort(), 60000);
      try {
        const response = await fetch(API + "/", { signal: request.signal });
        if (!response.ok) throw new Error("API unavailable");
        if (cancelled) return;
        clearTimeout(notice);
        if (loading) toast.success("Connected to Safw", { id, duration: 1500 });
      } catch {
        if (cancelled) return;
        if (attempt < 2) {
          retry = setTimeout(() => connect(attempt + 1), 5000);
        } else {
          clearTimeout(notice);
          toast.error("Couldn’t reach Safw. Please try again shortly.", { id, duration: 5000 });
        }
      } finally {
        clearTimeout(deadline);
      }
    }

    connect(0);
    return () => {
      cancelled = true;
      request?.abort();
      clearTimeout(notice);
      clearTimeout(retry);
      if (loading) toast.dismiss(id);
    };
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
                <Route path="/admin" element={<AdminDashboard />} />
                <Route element={<Layout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/ask" element={<Ask />} />
                  <Route path="/quran" element={<Quran />} />
                  <Route path="/quran/study" element={<QuranStudy />} />
                  <Route path="/quran/listen" element={<QuranListening />} />
                  <Route path="/quran/learn" element={<QuranLearn />} />
                  <Route path="/quran/practice" element={<QuranPractice />} />
                  <Route path="/quran/:number" element={<SurahReader />} />
                  <Route path="/quran/:unit/:number" element={<SurahReader />} />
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
                </Route>
                {/* Tasbih is fullscreen, no layout */}
                <Route path="/more/tasbih" element={<TasbihCounter />} />
              </Routes>
            </Suspense>
          </AIProvider>
        </BrowserRouter>
      </AuthProvider>
      <Toaster position="top-center" />
    </div>
  );
}

export default App;
