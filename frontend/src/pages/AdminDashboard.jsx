import { useEffect, useState, useRef, useCallback } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "@/context/AuthContext";
import Report from "../components/admin/Report";
import { exportRows, readSeries } from "../components/admin/reportData";

export default function AdminDashboard() {
  const { user, loading } = useAuth();
  if (loading) return <p role="status">Checking access…</p>;
  if (!user?.id) return <Navigate replace to="/more/profile" />;
  return <AuthorizedReport key={user.id} />;
}

function AuthorizedReport() {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState("");
  const request = useRef(null);

  // A fresh database check is required even when exporting a previously rendered report.
  const load = useCallback(async (range) => {
    const sequence = Symbol("report request");
    request.current = sequence;
    setBusy(!!range);
    setExportError("");
    try {
      const { data, error } = await supabase.rpc("safw_admin_summary");
      if (sequence !== request.current) return;
      if (error) {
        setResult({
          denied: error.code === "42501" || error.code === "PGRST301",
        });
        return;
      }
      const dates = readSeries(data?.series);
      setResult({ dates });
      if (range) {
        try {
          exportRows(dates.slice(-range));
        } catch {
          setExportError("Couldn’t download the CSV. Please try again.");
        }
      }
    } catch {
      if (sequence === request.current) setResult({});
    } finally {
      if (sequence === request.current) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const refresh = () => load();
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      request.current = null;
      window.removeEventListener("focus", refresh);
    };
  }, [load]);

  if (!result)
    return (
      <p className="py-12 text-center" role="status">
        Checking access…
      </p>
    );
  if (result.denied) return <Navigate replace to="/more/profile" />;
  if (!result.dates)
    return (
      <main className="p-8 text-center">
        <p role="alert">
          Couldn’t load analytics. Please refresh to try again.
        </p>
        <button className="m-4 underline" onClick={() => load()}>
          Refresh analytics
        </button>
        <Link to="/more/profile">Back to profile</Link>
      </main>
    );
  return (
    <Report
      dates={result.dates}
      onRefresh={() => load()}
      onExport={load}
      busy={busy}
      exportError={exportError}
    />
  );
}
