import { supabase } from "./supabase";
import { toast } from "sonner";

// Never attach an unscoped or guest bookmark to whichever account logs in next.
const storageKey = owner => "safw:bookmarks:v2:" + (owner || "guest");
const empty = () => ({ ayahs: [], hadiths: [], duas: [], answers: [] });

export function snapshot(owner) {
  try { return localStorage.getItem(storageKey(owner)); }
  catch { return null; }
}

export function parseBookmarks(raw) {
  const result = empty();
  try {
    const parsed = JSON.parse(raw);
    for (const kind of Object.keys(result)) {
      if (Array.isArray(parsed?.[kind])) result[kind] = parsed[kind].filter(item => item?.id != null);
    }
  } catch { /* Ignore invalid cached data. */ }
  return result;
}

export function writeLocal(owner, data) {
  localStorage.setItem(storageKey(owner), JSON.stringify(data));
  window.dispatchEvent(new Event("safw:bookmarks-update"));
}

// Serialize edits per account. A slow download must never overwrite a newer local edit.
const pending = new Map();
function enqueue(owner, operation) {
  if (!owner || !supabase) return;
  const task = (pending.get(owner) || Promise.resolve())
    .then(operation)
    .catch(() => toast.error("Bookmark sync failed. Check your connection."))
    .finally(() => {
      if (pending.get(owner) === task) pending.delete(owner);
    });
  pending.set(owner, task);
  return task;
}

export function syncBookmarks(owner) {
  const initial = snapshot(owner);
  return enqueue(owner, async () => {
    const result = empty();
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("bookmarks")
        .select("kind,item_id,item_data")
        .eq("user_id", owner)
        .order("kind").order("item_id")
        .range(offset, offset + 499);
      if (error) throw error;
      if (snapshot(owner) !== initial) return;
      for (const row of data) {
        if (Object.hasOwn(result, row.kind) && row.item_data?.id != null &&
            String(row.item_data.id) === row.item_id) {
          result[row.kind].push(row.item_data);
        }
      }
      if (data.length < 500) break;
    }
    writeLocal(owner, result);
  });
}

export function deleteRemoteBookmark(owner, kind, id) {
  return enqueue(owner, async () => {
    const { error } = await supabase.from("bookmarks").delete()
      .match({ user_id: owner, kind, item_id: String(id) });
    if (error) throw error;
  });
}

export function upsertRemoteBookmark(owner, kind, id, item) {
  return enqueue(owner, async () => {
    const { error } = await supabase.from("bookmarks").upsert({
      user_id: owner, kind, item_id: String(id), item_data: item,
      last_synced_at: new Date().toISOString()
    }, { onConflict: "user_id,kind,item_id" });
    if (error) throw error;
  });
}
