import { supabase } from "./supabase";

const actions = new Set([
  "hadith_opened", "quran_surah_opened", "audio_played", "dua_opened",
  "hadith_search_hit", "hadith_search_empty",
]);
const lastEvent = new Map();

// Only a fixed action name is sent. Supabase increments an hourly counter.
export async function trackEvent(action) {
  if (!supabase || !actions.has(action) || navigator.globalPrivacyControl === true ||
      navigator.doNotTrack === "1") return;
  const now = Date.now();
  if (now - (lastEvent.get(action) ?? -Infinity) < 5000) return;
  lastEvent.set(action, now);
  try {
    const { error } = await supabase.rpc("safw_record_activity", { action_name: action });
    if (error) lastEvent.delete(action);
  } catch {
    lastEvent.delete(action);
  }
}
