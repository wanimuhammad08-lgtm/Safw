import { useState, useSyncExternalStore } from "react";
import { Root, Portal, Overlay, Content, Title, Trigger, Close } from "@radix-ui/react-dialog";
import { SlidersHorizontal, X } from "lucide-react";
import TextSizeControl from "./TextSizeControl";
import { Switch } from "./ui/switch";
import "./duaSettings.css";

const KEY = "safw:dua:reader:v1";
const fields = [
  { key: "ar", label: "Arabic", min: 18, max: 38, initial: 23 },
  { key: "translation", label: "Translation", min: 13, max: 28, initial: 16 },
  { key: "latin", label: "Transliteration", min: 13, max: 28, initial: 15 },
];

function sizesFrom(saved) {
  return Object.fromEntries(fields.map(({ key, min, max, initial }) => [
    key, Number.isInteger(saved?.[key]) ? Math.min(max, Math.max(min, saved[key])) : initial,
  ]));
}

function readPreferences() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(KEY)); }
  catch { /* Fall back to the defaults for invalid or inaccessible storage. */ }
  return {
    ...sizesFrom(saved),
    showTranslation: saved?.showTranslation !== false,
    showTransliteration: saved?.showTransliteration !== false,
    expandAll: saved?.expandAll === true,
  };
}

// Keep this breakpoint aligned with the shared Hadith reader columns.
const mobileQuery = window.matchMedia?.("(max-width: 740px)");
function subscribeToWidth(notify) {
  mobileQuery?.addEventListener("change", notify);
  return () => mobileQuery?.removeEventListener("change", notify);
}
const isMobile = () => mobileQuery?.matches ?? true;

export function useDuaReading() {
  const mobile = useSyncExternalStore(subscribeToWidth, isMobile);
  const [prefs, setPrefs] = useState(readPreferences);
  function change(patch) {
    const value = { ...prefs, ...patch };
    setPrefs(value);
    try { localStorage.setItem(KEY, JSON.stringify(value)); }
    catch { /* The current reader still works when storage is blocked. */ }
  }
  const style = Object.fromEntries(fields.map(({ key }) => ["--dua-" + key, prefs[key] + "px"]));
  return { prefs, change, style, mobile };
}

export default function DuaSettings({ prefs, change, className = "dg-round cream shrink-0" }) {
  return (
    <Root>
      <Trigger className={className} title="Reading settings" aria-label="Reading settings">
        <SlidersHorizontal size={20} />
      </Trigger>
      <Portal>
        <Overlay className="dua-settings-shade" />
        <Content className="dua-settings" aria-describedby={undefined}>
          <div className="flex items-center justify-between mb-3">
            <Title className="text-xl font-bold tracking-tight">Reading settings</Title>
            <Close className="dg-round" aria-label="Close"><X size={20} /></Close>
          </div>
          <fieldset className="mb-3">
            <legend className="text-sm font-semibold text-muted-foreground">Reading options</legend>
            {["Translation", "Transliteration"].map(label => (
              <label key={label} className="flex min-h-12 items-center justify-between gap-3 cursor-pointer">
                {label}
                <Switch aria-label={"Show " + label.toLowerCase()} checked={prefs["show" + label]}
                  onCheckedChange={checked => change({ ["show" + label]: checked })} />
              </label>
            ))}
            <label className="flex min-h-12 items-center justify-between gap-3 cursor-pointer">
              Expand all on mobile
              <Switch aria-label="Expand all on mobile" checked={prefs.expandAll}
                disabled={!prefs.showTranslation && !prefs.showTransliteration}
                onCheckedChange={expandAll => change({ expandAll })} />
            </label>
          </fieldset>
          {fields.map(({ key, label, min, max }) => (
            <TextSizeControl key={key} label={label} min={min} max={max} value={prefs[key]}
              onChange={(value) => change({ [key]: value })} />
          ))}
          <div className="flex items-center justify-between mt-3 font-semibold">
            <button className="text-primary py-3" onClick={() => change(sizesFrom())}>Reset sizes</button>
            <Close className="rounded-xl bg-primary text-primary-foreground px-6 py-3">Done</Close>
          </div>
        </Content>
      </Portal>
    </Root>
  );
}
