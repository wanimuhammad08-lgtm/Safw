import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState } from "react";
import { Root, Trigger, Portal, Content } from "@radix-ui/react-popover";
import { Volume2, VolumeX, Pause, Play, SkipBack, SkipForward, X, SlidersHorizontal, Repeat, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Recitation } from "./Recitation";
import { clock, follow, reciterName } from "./reader";

function SleepStatus({deadline}){
  const [now,set]=useState(Date.now);
  useEffect(()=>{
    if(deadline==="end")return;
    const timer=setInterval(()=>set(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[deadline]);
  return <small className="qr-sleep">{deadline==="end"?"Stops at end":"Sleep · "+clock(Math.max(0,Math.ceil((deadline-now)/1000)))}</small>;
}

function Volume({prefs,save}) {
  const previous=useRef(prefs.volume || 1);
  const volume=Math.round(prefs.volume*100);
  function adjust(value) {
    if(value>0) previous.current=value;
    save({...prefs,volume:value});
  }
  return <Root>
    <Trigger aria-label="Playback volume" title={"Volume "+volume+"%"}>{volume?<Volume2/>:<VolumeX/>}</Trigger>
    <Portal>
      <Content side="top" sideOffset={12} collisionPadding={10} className="qr qr-volume" aria-label="Playback volume">
        <button onClick={()=>adjust(volume?0:previous.current)} aria-label={volume?"Mute recitation":"Unmute recitation"}>
          {volume?<Volume2/>:<VolumeX/>}
        </button>
        <input type="range" min="0" max="100" value={volume} aria-label="Recitation volume" onChange={e=>adjust(+e.target.value/100)}/>
        <output>{volume}%</output>
      </Content>
    </Portal>
  </Root>;
}

const Player = forwardRef(function Player({ area, open, status, covered, save, ...options }, ref) {
  const { prefs, verses, number, name, reciters } = options;
  const [state, update] = useReducer((s, changes) => ({ ...s, ...changes }), {});
  const { active, playing, verse, word, through, elapsed, duration, plan, phase, loading } = state;
  const audio = useRef(null), engine = useRef(null), latest = useRef();
  useLayoutEffect(() => { latest.current = { ...options, error:toast.error }; });
  useLayoutEffect(() => {
    const player = new Recitation(audio.current, () => latest.current, update);
    engine.current = player;
    return () => player.destroy();
  }, []);
  useEffect(() => { engine.current.configure(); }, [prefs.volume, prefs.speed]);
  useEffect(() => {
    const player = engine.current;
    if (player.reciter && player.reciter !== prefs.reciter) {
      if (player.state === "playing" || player.state === "loading") player.load(player.n);
      else player.stop();
    }
  }, [prefs.reciter]);

  useImperativeHandle(ref, () => ({
    start: (n, plan) => engine.current.start(n,plan),
    toggle: () => engine.current.toggle(),
    setSleep: value => engine.current.setSleep(value),
    sample: url => engine.current.sample(url),
    stop: () => engine.current.stop()
  }), []);

  useEffect(() => {
    status({ verse, playing, active });
    if (!active) return;
    const row = area.current.querySelector('[data-chapter="'+number+'"] [data-ayah-row="' + verse + '"]');
    row?.classList.add("reciting");
    if (row && playing && prefs.follow && !covered) {
      const box = row.getBoundingClientRect();
      if (box.top < 120 || box.bottom > window.innerHeight - 165) {
        follow(row, box.height > window.innerHeight - 285 ? "start" : "center");
      }
    }
    return () => row?.classList.remove("reciting");
  }, [verse, playing, active, area, number, status, prefs.follow, prefs.mode, verses, covered]);

  useLayoutEffect(() => {
    if (!active || !playing || !word || loading || covered || prefs.mode==="translation") return;
    const root=area.current;
    const selector='[data-chapter="'+number+'"] [data-ayah-row="'+verse+'"]';
    let marked=[];
    function clear() {
      marked.forEach(el=>el.classList.remove("spoken"));
      marked=[];
    }
    function sync() {
      const row=root.querySelector(selector);
      const next=[];
      for(let i=word; i<=(through || word); i++) {
        const el=row?.querySelector('[data-word="'+i+'"]');
        if(!el) {next.length=0;break;}
        next.push(el);
      }
      if(next.length===marked.length && next.every((el,i)=>el===marked[i])) return;
      clear();
      marked=next;
      marked.forEach(el=>el.classList.add("spoken"));
      const first=marked[0];
      if (first && prefs.follow) {
        const box=first.getBoundingClientRect();
        if (box.top<145 || box.bottom>window.innerHeight-180) follow(first);
      }
      root.dispatchEvent(new CustomEvent("reciting",{detail:first}));
    }
    sync();
    // Distant verses mount their word buttons only as they enter view.
    const observer=new MutationObserver(sync);
    observer.observe(root,{subtree:true,childList:true});
    return ()=>{
      observer.disconnect();
      clear();
      root.dispatchEvent(new CustomEvent("reciting"));
    };
  }, [word, through, verse, active, area, number, prefs, playing, loading, verses, covered]);

  const label = reciterName(reciters,prefs.reciter);
  useEffect(() => {
    try {
      if (playing) localStorage.setItem("deenguide:last-audio",JSON.stringify({ surah:number, surah_name:name, reciter_name:label }));
    } catch { /* Playback still works with browser storage disabled. */ }
  }, [playing, name, number, label]);
  const player = engine.current;
  const start=state.single?0:(player?.times?.[(options.first || 1)-1]?.start || 0)/1000;
  const stop=(!state.single && player?.times?.[options.last]?.start/1000) || duration;
  const repeating = plan && (plan.each !== 1 || plan.times !== 1);
  return <>
    <audio ref={audio} preload="none" />
    {active && <section className="qr-player" aria-label="Recitation player">
      {state.sleep && <SleepStatus key={state.sleep} deadline={state.sleep}/>}
      <div className="qr-progress">
        <span>{clock(Math.max(0,elapsed-start))}</span>
        <input type="range" min={start} step=".1" max={stop || start+1} value={elapsed || start} disabled={!!phase || !duration}
          aria-label={state.single ? "Verse position" : "Surah position"} onChange={e => player.seek(+e.target.value)} />
        <span>{clock(stop-start)}</span>
      </div>
      <div className="qr-flex">
        <button className="qr-track" onClick={() => open("Audio",verse)}>
          <b>{name} · {number}:{verse}</b><small>{phase || label}</small>
        </button>
        <Volume prefs={prefs} save={save}/>
        <button aria-label="Previous verse" disabled={options.single || verse <= (options.first || 1)} onClick={() => player.start(verse-1)}><SkipBack/></button>
        <button className="qr-primary" aria-label={playing ? "Pause recitation" : "Resume recitation"} onClick={() => player.toggle()}>
          {loading ? <Loader2 className="animate-spin"/> : playing ? <Pause/> : <Play/>}
        </button>
        <button aria-label="Next verse" disabled={options.single || verse >= (options.last || verses.length)} onClick={() => player.start(verse+1)}><SkipForward/></button>
        <button className="qr-repeat" aria-label="Repeat settings" aria-pressed={repeating} onClick={() => open("repeat",verse,{plan})}>
          <Repeat/>{repeating && <small>{plan.pass}/{plan.each} · {plan.round}/{plan.times || "∞"}</small>}
        </button>
        <button title={state.sleep ? state.sleep==="end" ? "Stops after this selection" : "Stops at "+new Date(state.sleep).toLocaleTimeString() : "Playback options"} aria-label="Playback options" onClick={() => open("playback",verse,{ ...state })}><SlidersHorizontal/></button>
        <button aria-label="Close player" onClick={() => player.stop()}><X/></button>
      </div>
    </section>}
  </>;
});
export default Player;
