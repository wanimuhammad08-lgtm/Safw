import { Sun, Bookmark, CircleHelp, UserRound } from "lucide-react";
import ToolPage, { ToolLink } from "@/components/ToolPage";
import { toast } from "sonner";

const preferences = ["safw:compass","safw-appearance","dg_location","dg_location_name","dg_country_code","dg_hijri_offset","dg_calc_method","dg_juristic","dg_tasbih_preset","dg_tasbih_bg","safw:reader:1"];

export default function AppSettings() {
  function reset() {
    if (!window.confirm("Reset your location, prayer, calendar, Tasbih and reader preferences on this device? Your bookmarks, questions and notes will stay saved.")) return;
    preferences.forEach(key=>localStorage.removeItem(key));
    toast.success("Preferences reset");
    window.location.reload();
  }
  return <ToolPage title="Settings" eyebrow="Preferences">
    <h2 className="mb-3 font-semibold">Appearance</h2>
    <p className="mb-6 flex items-center gap-3 border-y py-4 text-sm font-semibold text-primary">
      <Sun size={18} aria-hidden="true" /> Light
    </p>
    <h2 className="font-semibold">Account & data</h2>
    <div className="tool-group">
      <ToolLink icon={UserRound} to="/more/profile" title="Profile"/>
      <ToolLink icon={Bookmark} to="/bookmarks" title="Manage bookmarks"/>
      <ToolLink icon={CircleHelp} to="/more/help" title="Help & privacy"/>
    </div>
    <p className="sf-hint">Resetting preferences leaves your bookmarks, account, Quran notes and question history intact.</p>
    <button className="mt-2 py-3 text-sm font-semibold text-destructive" onClick={reset}>Reset preferences on this device</button>
  </ToolPage>;
}
