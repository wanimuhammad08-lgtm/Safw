import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { quran } from "../../lib/api";
import { privateHeaders } from "../../lib/privateHeaders";

const legacyKey = "safw:verse-notes";
function legacyNotes() {
  try {
    const items = JSON.parse(localStorage.getItem(legacyKey) || "{}");
    return Object.fromEntries(Object.entries(items).filter(([key, value]) =>
      /^\d{1,3}:\d{1,3}$/.test(key) && typeof value === "string" && value.trim()
    ));
  } catch { return {}; }
}

// Old notes belonged to this browser, not to a verified account. Only import
// them into the guest identity. Never overwrite a newer copy on the server.
export async function importGuestNotes(records, headers, live) {
  const available = legacyNotes();
  for (const [key, text] of Object.entries(available)) {
    if (!live()) return;
    if (!records[key]) {
      if (localStorage.getItem("safw:legacy-conflict:"+key)) continue;
      try { records[key] = await quran.saveNote(key,text,null,headers); }
      catch { continue; }
    }
    if (records[key].text !== text.trim()) {
      // A later removal of the remote copy must not resurrect the local copy.
      localStorage.setItem("safw:legacy-conflict:"+key,"1");
    } else {
      try {
        const remaining = JSON.parse(localStorage.getItem(legacyKey) || "{}");
        if (remaining[key] !== text) continue;
        delete remaining[key];
        localStorage.setItem(legacyKey,JSON.stringify(remaining));
      } catch { /* Matching data is already backed up. */ }
    }
  }
}

export function useVerseNotes() {
  const {session} = useAuth();
  const sessionRef = useRef(session);
  useEffect(()=>{sessionRef.current=session;},[session]);
  const [state,set] = useState({loading:true,records:{},legacy:{}});
  const [attempt,reload] = useState(0);
  const [saving,busy] = useState(false);
  const retry = useCallback(()=>reload(n=>n+1),[]);
  // The auth provider remounts the reader whenever the identity changes.
  useEffect(()=>{
    let active=true;
    const session = sessionRef.current;
    async function load() {
      set(s=>({...s,loading:true,error:false}));
      try {
        const headers=privateHeaders(session);
        const items=await quran.notes(headers);
        const records=Object.fromEntries(items.map(item=>[item.key,item]));
        if (!session && active) await importGuestNotes(records,headers,()=>active);
        if (active) set({records,legacy:session ? {} : legacyNotes(),loading:false});
      } catch {
        if (active) set(s=>({...s,error:true,loading:false,legacy:session ? {} : legacyNotes()}));
      }
    }
    load();
    return ()=>{active=false;};
  },[attempt]);

  const notes = useMemo(()=>({
    ...state.legacy,...Object.fromEntries(Object.entries(state.records).map(([key,value])=>[key,value.text]))
  }),[state.legacy,state.records]);
  async function save(key, text, revision) {
    if (saving || state.loading || state.error) return "Wait for notes to finish loading.";
    busy(true);
    try {
      const headers = privateHeaders(session);
      const record = text ? await quran.saveNote(key,text,revision,headers) : null;
      if (!text) await quran.removeNote(key,revision,headers);
      set(s=>{
        const records={...s.records};
        if (record) records[key]=record;
        else delete records[key];
        return {...s,records};
      });
      return null;
    } catch (err) {
      if (err.response?.status===409) return "Another tab changed this note. Copy your draft, then reload the saved version.";
      if (err.response?.status===401) return "Please sign in again before saving.";
      return "Save failed. Your draft is still here. Check your connection and try again.";
    } finally {busy(false);}
  }
  return {...state,notes,saving,save,retry,account:!!session};
}
