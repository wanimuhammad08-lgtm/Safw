import { privateHeaders } from "@/lib/privateHeaders";
import { createContext, useContext, useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ai } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

const AIContext = createContext();

export function AIProvider({ children }) {
  const { session } = useAuth();
  return <Conversation key={session?.user.id || "guest"} session={session}>{children}</Conversation>;
}

function Conversation({ session, children }) {
  const { pathname } = useLocation();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [syncError, setSyncError] = useState(false);
  const [before, setBefore] = useState(null);
  const started = useRef(false);

  // Read fresh credentials on each request so refreshed sessions keep working.
  function headers() {
    return privateHeaders(session);
  }

  async function restore(cursor) {
    setSyncing(true);
    try {
      const page = await ai.history(headers(), cursor);
      setHistory(previous => {
        const seen = new Set(previous.map(item => item.a?.id));
        const restored = page.items.filter(a => !seen.has(a.id)).map(a => ({ q: a.question, a }));
        return [...restored, ...previous];
      });
      setBefore(page.before);
      setSyncError(false);
    } catch {
      setSyncError(true);
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    if (pathname === "/ask" && !started.current) {
      started.current = true;
      restore();
    }
    // Load once per identity, only when the user first visits Ask AI.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  async function ask(text) {
    const q = text?.trim();
    if (!q || loading || syncing) return;
    const prior = history.filter(item => item.a).slice(-6).flatMap(item => [
      { role: "user", content: item.q },
      { role: "assistant", content: item.a.detailed_answer || item.a.answer }
    ]);
    setHistory(h => [...h, { q }]);
    setLoading(true);
    try {
      const a = await ai.ask({ question: q, conversation_history: prior }, headers());
      setHistory(h => [...h.slice(0, -1), { q, a }]);
    } catch (e) {
      const detail = e.response?.data?.detail;
      const error = typeof detail === "string" ? detail : "Could not get an answer. Please try again.";
      setHistory(h => [...h.slice(0, -1), { q, error }]);
    } finally {
      setLoading(false);
    }
  }

  async function clearHistory() {
    if (loading || syncing || !window.confirm("Delete all questions and answers from this history? This cannot be undone.")) return;
    setSyncing(true);
    try {
      await ai.clear(headers());
      setHistory([]);
      setBefore(null);
      setSyncError(false);
      toast.success("History cleared");
    } catch {
      toast.error("Could not clear your history. Please try again.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <AIContext.Provider value={{ history, loading, ask, clearHistory, syncing, syncError,
      hasEarlier: Boolean(before), loadEarlier: () => restore(before), signedIn: Boolean(session) }}>
      {children}
    </AIContext.Provider>
  );
}

export const useAI = () => useContext(AIContext);
