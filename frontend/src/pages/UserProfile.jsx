import ToolPage from "@/components/ToolPage";
import { useState, useEffect } from "react";
import { User, LogOut, LogIn, Trash, Shield, Eye, EyeOff, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useBookmarks } from "../lib/bookmarks";
import { supabase } from "../lib/supabase";

export default function UserProfile() {
  const { user, signIn, signUp, signOut, loading } = useAuth();
  const { clearAll } = useBookmarks();

  const [mode, setMode] = useState("login"); // "login" | "register"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailNotice, setEmailNotice] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // The dashboard RPC independently enforces access.
  useEffect(() => {
    if (user) {
      supabase.from('profiles').select('role').eq('id', user.id).single().then(({ data }) => {
        setIsAdmin(data?.role === 'admin');
      });
    }
  }, [user]);

  const sendEmailLink = async (event) => {
    const input = event.currentTarget.form.elements.email;
    if (!input.reportValidity() || isSubmitting) return;
    setEmailNotice("");
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: mode === "register" },
      });
      if (error) {
        if (error.status === 429) setEmailNotice("Too many email requests. Please wait before trying again.");
        else setEmailNotice("We couldn’t send the link. Check your email address or try again later.");
        return;
      }
      setPassword("");
      setEmailNotice(mode === "register"
        ? "Check your inbox. Open the Safw email link to confirm your account and sign in."
        : "If this account is registered, check your inbox for a sign-in link.");
    } catch {
      setEmailNotice("Couldn’t connect. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) { toast.error("Please fill in all fields"); return; }
    if (!email.includes("@")) { toast.error("Please enter a valid email address"); return; }

    setEmailNotice("");
    setIsSubmitting(true);
    try {
      const { error } = await signIn(email, password);
      setIsSubmitting(false);

      if (error) {
        const msg = (error.message || "").toLowerCase();
        const status = error.status || error?.code || 0;


        if (msg.includes("invalid login credentials") || msg.includes("invalid_credentials") || msg.includes("invalid credentials")) {
          toast.error("Incorrect email or password. Please try again.");
        } else if (msg.includes("email not confirmed")) {
          toast.error("Please verify your email before signing in. Check your inbox.");
        } else if (msg.includes("user not found") || msg.includes("no user found")) {
          toast.error("No account found with this email. Please register first.");
        } else if (status === 429) {
          toast.error("Too many attempts. Please wait a minute and try again.");
        } else if (msg.includes("network") || msg.includes("fetch")) {
          toast.error("Network error. Please check your internet connection.");
        } else {
          toast.error("Incorrect email or password. Please try again.");
        }
        return;
      }

      toast.success("Welcome back!");
    } catch {
      setIsSubmitting(false);

      toast.error("Something went wrong. Please check your connection and try again.");
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!email || !password) { toast.error("Please fill in all fields"); return; }
    if (!email.includes("@")) { toast.error("Please enter a valid email address"); return; }
    if (password.length < 10) { toast.error("Choose a password of at least 10 characters"); return; }

    setEmailNotice("");
    setIsSubmitting(true);
    try {
      const { data, error } = await signUp(email, password);
      setIsSubmitting(false);

      if (error) {
        const msg = (error.message || "").toLowerCase();
        const status = error.status || 0;


        if (msg.includes("not authorized") || error.code === "email_address_not_authorized") {
          toast.error("Registration is currently limited to team members.");
        } else if (msg.includes("already registered") || msg.includes("already been registered") || msg.includes("user_already_exists") || msg.includes("already exists")) {
          toast.error("An account with this email already exists. Please sign in instead.");
        } else if (msg.includes("invalid email") || msg.includes("unable to validate")) {
          toast.error("Please enter a valid email address.");
        } else if (msg.includes("password") && (msg.includes("weak") || msg.includes("short"))) {
          toast.error("Password is too weak. Use at least 10 characters.");
        } else if (msg.includes("signup_disabled") || msg.includes("signups not allowed")) {
          toast.error("Registration is currently disabled. Please try again later.");
        } else if (status === 429 || msg.includes("rate limit")) {
          toast.error("Email rate limit reached. Please wait a few minutes before trying again.");
        } else if (msg.includes("network") || msg.includes("fetch") || msg.includes("body stream")) {
          toast.error("Network error. Please check your connection and try again.");
        } else {
          toast.error("Registration failed. Please try again.");
        }
        return;
      }

      if (data?.session) {
        toast.success("Welcome to Safw!");
      } else {
        setMode("login");
        setPassword("");
        setEmailNotice("Check your email to confirm registration, then sign in.");
      }
    } catch {
      setIsSubmitting(false);

      toast.error("Something went wrong. Please check your connection and try again.");
    }
  };

  const handleLogout = async () => {
    const error = await signOut();
    if (error) toast.error("Sign out failed. Please try again.");
    else toast.success("Signed out on this device.");
  };

  const handleClearLocalData = () => {
    if (window.confirm("Are you sure you want to clear all offline bookmarks? This cannot be undone.")) {
      clearAll();
      toast.success("Local bookmarks cleared.");
    }
  };

  if (loading) {
     return <div className="p-8 text-center">Loading...</div>;
  }

  if (user) {
    return (
      <ToolPage title="Profile" eyebrow="Your space" className="sf-profile">
      <div className="tool-card text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-primary text-primary-foreground ">
            <span className="font-heading text-3xl font-bold">{user.email.charAt(0).toUpperCase()}</span>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{user.email}</p>

          <div className="mt-8 flex flex-col gap-3">
             <button
               onClick={handleLogout}
               className="inline-flex w-full justify-center items-center gap-2 rounded-xl border border-border bg-background px-6 py-3 text-sm font-semibold transition hover:bg-accent"
             >
               <LogOut className="h-4 w-4" /> Sign Out
             </button>

             {isAdmin && (
               <Link
                 to="/admin"
                 className="inline-flex w-full justify-center items-center gap-2 rounded-xl border border-primary bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow transition hover:bg-primary/90"
               >
                 <Shield className="h-4 w-4" /> Go to Admin Dashboard
               </Link>
             )}
             <button
               onClick={handleClearLocalData}
               className="inline-flex w-full justify-center items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-3 text-sm font-semibold text-destructive transition hover:bg-destructive/10"
             >
               <Trash className="h-4 w-4" /> Clear local bookmarks
             </button>
          </div>
        </div>
      </ToolPage>
    );
  }

  return (
    <ToolPage title="Profile" eyebrow="Your space" className="sf-profile">
      <div className="tool-card">
        <div className="mb-6 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-primary/10">
            <User className="h-8 w-8 text-primary" />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {mode === "login" ? "Sign in to sync your bookmarks" : "Create an account to save your progress"}
          </p>
        </div>

        {/* Toggle */}
        <div className="tool-switch">
          <button
            disabled={isSubmitting} onClick={() => {setEmailNotice(""); setPassword(""); setMode("login");}}
            aria-pressed={mode === "login"}
          >
            Sign In
          </button>
          <button
            disabled={isSubmitting} onClick={() => {setEmailNotice(""); setPassword(""); setMode("register");}}
            aria-pressed={mode === "register"}
          >
            Register
          </button>
        </div>

        <form onSubmit={mode === "login" ? handleLogin : handleRegister} className="space-y-4">
          {mode === "register" && process.env.REACT_APP_PUBLIC_EMAIL_ENABLED !== "true" &&
            <p className="rounded-xl bg-accent p-3 text-sm">Registration is currently limited to invited team members. You can still use Safw as a guest.</p>}
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="email">Email</label>
            <input
              type="email" required id="email" autoComplete="email"
              value={email}
              disabled={isSubmitting} onChange={(e) => {setEmail(e.target.value); setEmailNotice("");}}
              placeholder="your@email.com"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password" required autoComplete={mode==="login"?"current-password":"new-password"} type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "login" ? "••••••••" : "At least 10 characters"}
                className="w-full rounded-xl border border-border bg-background px-4 py-3 pr-10 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                aria-label={showPassword?"Hide password":"Show password"} onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="tool-action w-full py-3 transition hover:bg-primary/90 active:scale-[0.98] disabled:opacity-70"
          >
            <LogIn className="mr-2 inline h-4 w-4" />
            {isSubmitting ? "Please wait..." : (mode === "login" ? "Sign In" : "Create Account")}
          </button>
          <button type="button" onClick={sendEmailLink} disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-3 text-sm font-semibold text-primary hover:bg-accent disabled:opacity-60">
            <Mail size={17} />
            {mode === "register" ? "Register with email link" : "Sign in with email link"}
          </button>
          {emailNotice && <p role="status" className="rounded-xl bg-accent p-3 text-sm">{emailNotice}</p>}
        </form>
      </div>
    </ToolPage>
  );
}
