import { useState } from "react";
import { Cloud, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function VerseNote({noteStore:store,close,verses,panel}) {
  const verse=verses[panel.n-1];
  const key=verse.verse_key;
  if (store.loading) return <p role="status"><Loader2 className="animate-spin"/>Loading note…</p>;
  if (store.error) return <div className="qr-scroll">
    <p role="alert">Couldn’t reach your notes. Reconnect before editing.</p>
    {store.notes[key] && <p className="qr-prose" dir="auto">{store.notes[key]}</p>}
    <button className="qr-primary" onClick={store.retry}>Retry</button>
  </div>;
  return <Editor store={store} verse={verse} close={close}/>;
}

function Editor({store,verse,close}) {
  const key=verse.verse_key;
  const [revision] = useState(store.records[key]?.revision ?? null);
  const [body,set] = useState(store.notes[key] || "");
  const [error,fail] = useState("");
  const [removing,remove] = useState(false);
  async function submit(value) {
    const message=await store.save(key,value,revision);
    if (message) {fail(message);remove(false);return;}
    toast.success(value ? "Note saved" : "Note removed");
    close();
  }
  return <>
    <div className="qr-scroll">
      <p className="qr-flex"><Cloud/> {store.account?"Saved privately to your Safw account":"Private guest notes · accessible from this browser"}</p>
      <details className="qr-note-verse"><summary>View verse {key}</summary><div lang="ar" dir="rtl" className="qr-quote">{verse.text_uthmani}</div></details>
      {store.legacy[key] && <details><summary>Earlier browser copy · not synced</summary><p dir="auto" className="qr-prose">{store.legacy[key]}</p></details>}
      <textarea aria-label="Note" dir="auto" rows={10} maxLength={10000} value={body} disabled={store.saving}
        onChange={e=>set(e.target.value)} placeholder="Write your reflection…"/>
      <small>{body.length.toLocaleString()} / 10,000</small>
      {error && <div role="alert"><p>{error}</p><button className="qr-source" onClick={store.retry}>Reload saved version</button></div>}
      {removing && <p role="alert">Remove the saved note for {key}?</p>}
    </div>
    <div className="qr-flex qr-bottom">
      {removing ? <>
        <button disabled={store.saving} onClick={()=>remove(false)}>Cancel</button>
        <button disabled={store.saving} className="qr-primary" onClick={()=>submit("")}>Confirm removal</button>
      </> : <>
        {revision && <button disabled={store.saving} onClick={()=>remove(true)}><Trash2/>Remove note</button>}
        <button className="qr-primary" disabled={store.saving || !body.trim() || body.length>10000} onClick={()=>submit(body.trim())}>
          {store.saving?"Saving…":"Save note"}
        </button>
      </>}
    </div>
  </>;
}
