import { SafwLogo } from "@/components/SafwLogo";
import ToolPage from "@/components/ToolPage";

const questions = [
  ["How do I check an AI answer?", "Read the linked verses and hadith in context. AI summaries can make mistakes. Ask a qualified scholar for a personal ruling, especially when circumstances or schools of law differ."],
  ["How do I change prayer times?", "Open Prayer times and check your city, calculation method and juristic method. Compare the result with your local mosque’s timetable."],
  ["Why is my Hijri date different?", "Local moon sightings can vary. Choose Adjust dates in the Islamic calendar to match your community. The date converter uses the same adjustment."],
  ["Where are my notes and questions saved?", "Safw uses a server database for Quran notes and Ask AI history. Guest access can depend on this browser’s stored identifier. Clearing site data can lose that access without deleting the server records. Avoid including sensitive personal details in questions."],
  ["What stays on this device?", "Preferences, your selected location and local bookmarks are kept in browser storage. Signed-in bookmarks can sync to your account. Reset preferences in Settings to remove saved settings. Use Bookmarks to manage saved items."],
  ["Can I use Safw offline?", "An already loaded counter or calculator can work without a connection. Loading a new page, streaming recitations, searching online sources and syncing data may require internet access."],
  ["How do I verify a guide?", "Expand a step and open its sources. Quran references open in Safw. Hadith references include the narrator and a link to the report. For an individual case, consult a qualified scholar."]
];

export default function Help() {
  return <ToolPage title="Help & About" eyebrow="Support">
    <div className="tool-card mb-6 flex items-center gap-4">
      <SafwLogo size={52}/><div><h2 className="text-xl font-bold">Safw</h2><p className="sf-hint">Read, reflect and plan your daily worship.</p></div>
    </div>
    <h2 className="font-semibold">Common questions</h2>
    <div className="tool-group">{questions.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
  </ToolPage>;
}
