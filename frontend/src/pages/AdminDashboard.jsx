import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Activity, ArrowLeft, BookMarked, RefreshCw, Users, Volume2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { ActivityChart, Breakdown, Metric } from "../components/admin/AnalyticsWidgets";
import "../components/tools.css";

function Summary({data}) {
  const {accounts, bookmarks, events, saved, days, hours, signed_in: signedIn} = data;
  const total = Object.values(events).reduce((sum,n)=>sum+n,0);
  const hits = events.hadith_search_hit || 0;
  const empty = events.hadith_search_empty || 0;
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Metric icon={Users} label="Verified accounts" value={accounts} />
      <Metric icon={BookMarked} label="Saved bookmarks" value={bookmarks} />
      <Metric icon={Activity} label="Events · 14 days" value={total} />
      <Metric icon={Volume2} label="Audio plays · 14 days" value={events.audio_played || 0} />
    </div>
    <ActivityChart days={days} hours={hours} />
    <div className="grid gap-4 md:grid-cols-2">
      <Breakdown title="Feature usage" note="Recorded activity over 14 days" rows={[
        ["Quran chapters",events.quran_surah_opened || 0], ["Audio plays",events.audio_played || 0],
        ["Hadith collections",events.hadith_opened || 0], ["Hadith searches", hits+empty],
        ["Dua categories",events.dua_opened || 0]
      ]}/>
      <Breakdown title="Bookmarks by section" note="Current totals across accounts" rows={[
        ["Ayahs",saved.ayahs || 0],["Hadiths",saved.hadiths || 0],
        ["Duas",saved.duas || 0],["Answers",saved.answers || 0]
      ]}/>
      <Breakdown title="Hadith search" note="Result counts over 14 days" rows={[
        ["With matches",hits],["No matches",empty]
      ]}/>
      <Breakdown title="Guest and account activity" note="Events over 14 days" rows={[
        ["Signed in",signedIn],["Guest",total-signedIn]
      ]}/>
    </div>
    <p className="text-xs leading-relaxed text-muted-foreground">Counts reflect recorded activity. Searches, questions, notes and account details stay private.</p>
  </div>;
}

export default function AdminDashboard() {
  const { user, loading } = useAuth();
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const uid = user?.id;
  useEffect(() => {
    if (!uid || loading) return;
    let active = true;
    async function load() {
      try {
        const {data,error} = await supabase.rpc("safw_admin_summary");
        if (!active) return;
        if (error || !data) {
          setResult({uid, denied:error?.code === "42501", failed:true});
        } else {
          setResult({uid,data});
        }
      } catch {
        if (active) setResult({uid,failed:true});
      }
    }
    load();
    const refresh = () => {
      setResult(null);
      setVersion(v=>v+1);
    };
    window.addEventListener("focus",refresh);
    return () => {
      active = false;
      window.removeEventListener("focus",refresh);
    };
  }, [uid,loading,version]);

  if (loading) return <p role="status">Checking access…</p>;
  if (!uid) return <Navigate replace to="/more/profile" />;
  if (result?.uid !== uid) return <p className="py-12 text-center" role="status">Checking access…</p>;
  if (result.denied) return <Navigate replace to="/more/profile" />;

  return <section className="sf-tool" style={{maxWidth:900}}>
    <div className="tool-header">
      <Link className="tool-icon" aria-label="Back to profile" to="/more/profile"><ArrowLeft size={19}/></Link>
      <div><p className="tool-label">Safw · Admin</p><h1>Analytics</h1></div>
      <button className="tool-icon" aria-label="Refresh analytics"
        onClick={()=>{setResult(null);setVersion(v=>v+1);}}><RefreshCw size={18}/></button>
    </div>
    {result.failed ? <p className="tool-card" role="alert">Couldn’t load analytics. Please refresh to try again.</p>
      : <Summary data={result.data} />}
  </section>;
}
