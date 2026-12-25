import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { SafwLogo } from "./SafwLogo";
import { Home, BookOpen, Hand, LayoutGrid, Sparkles, ScrollText, Bookmark, UserRound } from "lucide-react";

const navItems = [
  { to: "/", label: "Home", icon: Home, id: "home" },
  { to: "/ask", label: "Ask AI", icon: Sparkles, id: "ask" },
  { to: "/quran", label: "Quran", icon: BookOpen, id: "quran" },
  { to: "/hadith", label: "Hadith", icon: ScrollText, id: "hadith" },
  { to: "/duas", label: "Dua", icon: Hand, id: "duas" },
  { to: "/more", label: "More", icon: LayoutGrid, id: "more" },
];

function Navigation({ mobile = false }) {
  return (
    <nav aria-label="Main" className={mobile ? "dg-dock lg:hidden" : "hidden items-center gap-1 lg:flex"}>
      {navItems.map(({ to, label, icon: Icon, id }) => (
        <NavLink key={to} to={to} end={to === "/"} className="dg-nav"
          data-testid={"nav-" + id + (mobile ? "-bottom" : "")}>
          <Icon aria-hidden size={mobile ? 21 : 17} strokeWidth={1.8} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export const Layout = () => {
  const home = useLocation().pathname === "/";
  const [citySlot, setCitySlot] = useState(null);
  return (
  <div className="min-h-screen bg-background text-foreground">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-3">Skip to content</a>
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
      <div className="dg-width flex h-16 items-center justify-between lg:h-[76px]">
        <Link to="/" data-testid="brand-link" className="flex min-h-11 items-center gap-2.5">
          <SafwLogo />
          <span className="text-2xl font-bold tracking-tight">Safw</span>
        </Link>
        <Navigation />
        {home && <div ref={setCitySlot} className="lg:hidden" />}
        <div className={home ? "hidden lg:flex lg:gap-2" : "flex gap-1 lg:gap-2"}>
          <Link aria-label="Bookmarks" to="/bookmarks" className="dg-round"><Bookmark size={19}/></Link>
          <Link aria-label="Profile" to="/more/profile" className="dg-round bg-accent"><UserRound size={19}/></Link>
        </div>
      </div>
    </header>
    <main id="main" className="dg-width pb-28 pt-5 sm:pt-8 lg:pb-14">
      <Outlet context={citySlot} />
    </main>
    <Navigation mobile />
    <footer className="hidden border-t bg-card/40 py-6 text-center text-sm text-muted-foreground lg:block">
      Safw · For personal study. Consult a qualified scholar for individual guidance.
    </footer>
  </div>
);

};
