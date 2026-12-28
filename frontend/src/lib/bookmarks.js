import { useCallback, useMemo, useSyncExternalStore } from "react";
import { deleteRemoteBookmark, upsertRemoteBookmark, snapshot, parseBookmarks, writeLocal } from "./syncBookmarks";
import { useAuth } from "@/context/AuthContext";

function subscribe(sync) {
  window.addEventListener("safw:bookmarks-update", sync);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener("safw:bookmarks-update", sync);
    window.removeEventListener("storage", sync);
  };
}

export const useBookmarks = () => {
  const { user } = useAuth();
  const owner = user?.id;
  const raw = useSyncExternalStore(subscribe, () => snapshot(owner));
  const data = useMemo(() => parseBookmarks(raw), [raw]);

  const toggle = useCallback((kind, item, idKey = "id") => {
    const current = parseBookmarks(snapshot(owner));
    const list = current[kind] || [];
    const exists = list.find((x) => String(x[idKey]) === String(item[idKey]));
    const next = {
      ...current,
      [kind]: exists ? list.filter((x) => String(x[idKey]) !== String(item[idKey])) : [...list, item],
    };
    writeLocal(owner, next);

    // Optimistic background sync
    if (owner) {
      if (exists) {
        deleteRemoteBookmark(owner, kind, item[idKey]);
      } else {
        upsertRemoteBookmark(owner, kind, item[idKey], item);
      }
    }
  }, [owner]);


  const organizeAyah = useCallback((id, name) => {
    const current = parseBookmarks(snapshot(owner));
    const item = current.ayahs.find(a => a.id === id);
    const label = name.trim().replace(/\s+/g, " ");
    if (!item || !label || label.length > 48) return false;
    const names = collectionNames(item);
    const collections = names.includes(label) ? names.filter(n=>n!==label) : [...names,label];
    if (collections.length > 24) return false;
    const updated = {...item,collections};
    writeLocal(owner,{...current,ayahs:current.ayahs.map(a=>a===item?updated:a)});
    if (owner) upsertRemoteBookmark(owner,"ayahs",id,updated);
    return true;
  },[owner]);

  const isBookmarked = useCallback(
    (kind, id, idKey = "id") => {
      return (data[kind] || []).some((x) => String(x[idKey]) === String(id));
    },
    [data]
  );


  const remove = useCallback((kind, id, idKey = "id") => {
    const current = parseBookmarks(snapshot(owner));
    writeLocal(owner, { ...current, [kind]: (current[kind] || []).filter((x) => String(x[idKey]) !== String(id)) });

    if (owner) {
      deleteRemoteBookmark(owner, kind, id);
    }
  }, [owner]);


  const clearAll = useCallback(() => {
    writeLocal(owner, { ayahs: [], hadiths: [], duas: [], answers: [] });
  }, [owner]);

  return { data, toggle, organizeAyah, isBookmarked, remove, clearAll };
};

export function collectionNames(item) {
  return Array.isArray(item.collections)
    ? [...new Set(item.collections.filter(c=>typeof c==="string" && c.trim() && c.length<=48))]
    : [];
}
