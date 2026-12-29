import { qurancom } from "../../lib/qurancom";
import { afterVerse, audioUrl, plain, positionAt, recordingFits, timeline, verseTiming } from "./reader";

// One media element owns playback. Only the player receives clock updates.
// Each new command invalidates pending requests, speech, delays and frame callbacks.
export class Recitation {
  constructor(audio, getOptions, update) {
    this.audio = audio;
    this.options = getOptions;
    this.update = update;
    this.samples = new Audio();
    this.generation = 0;
    this.checkSleep=()=>this.expired();
    this.audio.onended = () => this.advance();
    this.audio.ondurationchange = () => this.checkRecording();
    this.audio.ontimeupdate = () => this.tick();
    this.audio.onerror = () => this.fail();
    this.audio.onplaying = () => { if(this.state==="playing")this.frame(); else this.audio.pause(); };
    this.audio.onwaiting = () => {
      if (this.state === "playing") {
        this.buffered = null;
        this.update({ loading:true, word:null });
      }
    };
    this.audio.onpause = () => {
      // A pause event queued by the previous source can arrive after play().
      if (this.audio.paused && !this.audio.ended && this.state === "playing") this.pause();
    };
  }

  configure() {
    const { speed, volume } = this.options().prefs;
    this.audio.playbackRate = speed;
    this.audio.volume = this.samples.volume = volume;
  }

  cancel() {
    this.generation++;
    this.request?.abort();
    this.request = new AbortController();
    this.state = "idle";
    this.audio.pause();
    this.samples.pause();
    if (this.speaking) window.speechSynthesis?.cancel();
    this.speaking = false;
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
  }

  setSleep(value) {
    clearTimeout(this.sleepTimer);
    document.removeEventListener("visibilitychange",this.checkSleep);
    this.sleep = value === "end" ? "end" : [15,30,60].includes(value) ? Date.now()+value*60000 : null;
    if (typeof this.sleep === "number") {
      this.sleepTimer=setTimeout(()=>this.stop(), value*60000);
      document.addEventListener("visibilitychange",this.checkSleep);
    }
    this.update({sleep:this.sleep});
  }

  expired() {
    if (typeof this.sleep !== "number" || Date.now()<this.sleep) return false;
    this.stop();
    return true;
  }

  stop() {
    this.setSleep(null);
    this.cancel();
    this.update({ active:false, playing:false, loading:false, verse:0, word:null, phase:"" });
  }

  destroy() {
    clearTimeout(this.sleepTimer);
    document.removeEventListener("visibilitychange",this.checkSleep);
    this.cancel();
    const a = this.audio;
    a.ondurationchange = a.onended = a.onerror = a.ontimeupdate = a.onplaying = a.onwaiting = a.onpause = null;
    a.removeAttribute("src");
    a.load();
  }

  pause() {
    if (this.state === "playing") {
      this.state = "paused";
      this.audio.pause();
      cancelAnimationFrame(this.raf);
    } else if (this.state !== "paused") {
      this.cancel();
    }
    this.buffered = null;
    this.update({ playing:false, loading:false, word:null, phase:"" });
  }

  toggle() {
    if (this.state === "paused") {
      this.samples.pause();
      this.play();
    } else if (this.state !== "idle") this.pause();
    else if (this.plan) this.load(this.n);
    else this.start(1);
  }

  sample(path) {
    this.pause();
    this.samples.src = audioUrl(path,true);
    this.samples.play().catch(e => { if (e.name !== "AbortError") this.options().error("Word audio unavailable"); });
  }

  start(n, repeat = {}) {
    this.continuous = Object.keys(repeat).length === 0;
    this.plan = { from:n, to:this.options().last || this.options().verses.length, times:1, each:1, delay:0, pass:1, round:1, ...repeat };
    this.load(n);
  }

  async load(n,skipAlternate=false) {
    this.cancel();
    const token = this.generation;
    const { verses, prefs, number } = this.options();
    const signal = this.request.signal;
    this.n = n;
    this.state = "loading";
    this.update({ active:true, playing:true, verse:n, word:null, loading:true, phase:"", plan:this.plan });
    try {
      // Only use matching chapter/verse catalog pairs. IDs 8 and 11 differ.
      if (this.reciter !== prefs.reciter) {
        this.reciter = prefs.reciter;
        this.track = null;
        this.chapterTrack = null;
        this.fallback = !!this.options().single || ![1,2,3,4,5,6,7,9,10,12].includes(prefs.reciter);
      }
      if (!this.chapterTrack && !this.fallback) {
        const file = await qurancom.chapterAudio(number,prefs.reciter,signal).catch(() => null);
        if (token !== this.generation) return;
        const times = timeline(file,verses);
        if (times) this.chapterTrack = { url:audioUrl(file.audio_url), times };
        else this.fallback = true;
      }
      // At an explicit start with no reliable chapter cue, try the same
      // reciter's verse file. Always change the audio and timings together.
      const chapter=this.fallback ? null : this.chapterTrack;
      let track=chapter;
      if (!chapter || (!skipAlternate && chapter.times[n-1].partial)) {
        const file = await qurancom.verseAudio(verses[n-1].verse_key,prefs.reciter,signal).catch(()=>null);
        if (token !== this.generation) return;
        if (file?.url) {
          const times=verseTiming(file,n,verses[n-1]);
          // For two incomplete files retain the chapter clock, unless only
          // the verse file has usable cues. Never splice two clocks.
          if (!chapter || !times[0].partial || (!chapter.times[n-1].segments.length && times[0].segments.length)) track={url:audioUrl(file.url),times};
        }
        if (!track) throw Error();
      }
      this.track=track===chapter ? chapter : null;
      this.times = track.times;
      const a = this.audio;
      if (a.src !== track.url || a.error) a.src = track.url;
      a.currentTime = n === 1 ? 0 : (this.times[n-1]?.start || 0) / 1000;
      this.update({ url:track.url, single:!this.track, elapsed:a.currentTime, duration:a.duration || 0 });
      this.play();
    } catch {
      if (token === this.generation) this.fail();
    }
  }

  play() {
    if (this.expired()) return;
    const token = this.generation;
    this.configure();
    this.state = "playing";
    this.update({ playing:true, loading:true });
    this.audio.play().catch(e => {
      if (token === this.generation && this.state === "playing" && e.name !== "AbortError") this.fail();
    });
  }

  fail() {
    if (this.state === "idle") return;
    if (!this.track && this.chapterTrack && !this.fallback) {
      // Verse media failed. Retry the original chapter without the bad cue.
      this.track=this.chapterTrack;
      this.load(this.n,true);
    } else if (this.track) {
      this.fallback = true;
      this.track = null;
      this.load(this.n);
    } else {
      this.stop();
      this.options().error("Recitation unavailable. Try another reciter or check your connection.");
    }
  }

  checkRecording() {
    if (!["playing","paused"].includes(this.state) || !this.times ||
        recordingFits(this.times,this.audio.duration,!!this.track)) return true;
    if (this.track && this.state==="playing") {
      // Start this ayah with the selected reciter's own verse recording.
      this.fail();
      return false;
    }
    if (!this.track) {
      // A verse-only recording has no other clock we can safely use.
      this.times[0].segments=[];
      this.buffered=null;
      this.update({word:null,through:null});
    }
    return true;
  }

  frame() {
    cancelAnimationFrame(this.raf);
    this.tick();
    if (this.state === "playing") this.raf = requestAnimationFrame(() => this.frame());
  }

  tick() {
    if (this.expired()) return;
    if (this.state !== "playing" || this.audio.seeking || this.audio.readyState < 3 || !this.checkRecording()) return;
    const ms = this.audio.currentTime * 1000;
    const { verse, word, through } = positionAt(this.times, ms);
    // Some media elements briefly report the previous verse during a seek.
    if (verse < this.n) return;
    if (verse > this.n) {
      const next = afterVerse(this.plan,this.n);
      const { speakTranslation, speakTafsir } = this.options().prefs;
      // Continuous playback used to bypass load() and its paired verse
      // fallback. Re-enter it only at a boundary that needs another file.
      const needsFile=this.times[verse-1]?.partial;
      if (next?.next !== this.n + 1 || verse!==next.next || needsFile ||
          this.plan.delay || speakTranslation || speakTafsir) {
        this.advance();
        return;
      }
      this.plan = next;
      this.n = verse;
    }
    const elapsed = Math.floor(ms/1000);
    if (this.lastTime !== elapsed || this.lastWord !== word || this.lastThrough !== through || this.lastVerse !== verse || this.buffered !== this.generation) {
      this.lastTime = elapsed;
      this.lastWord = word;
      this.lastThrough = through;
      this.lastVerse = verse;
      this.buffered = this.generation;
      this.update({ elapsed, duration:this.audio.duration, verse:this.n, word, through, loading:false, plan:this.plan });
    }
  }

  seek(seconds) {
    if (!["paused","playing"].includes(this.state)) return;
    const {first=1,last}=this.options();
    if(this.track) {
      const start=this.times[first-1].start;
      const end=this.times[last]?.start;
      seconds=Math.max(start,Math.min(seconds*1000,end?end-1:Infinity))/1000;
    }
    const { verse, word, through } = positionAt(this.times,seconds*1000);
    if (verse < this.plan.from || verse > this.plan.to) {
      this.plan = { from:this.options().first || 1, to:this.options().last || this.options().verses.length, each:1, pass:1, times:1, round:1, delay:0 };
    }
    this.n = verse;
    this.buffered = null;
    this.audio.currentTime = seconds;
    this.update({ verse, through, word:this.state==="playing" && !this.audio.seeking && this.audio.readyState>=3 ? word : null, elapsed:seconds, plan:this.plan });
  }

  async advance() {
    if (this.expired() || this.state !== "playing") return;
    this.state = "between";
    this.audio.pause();
    cancelAnimationFrame(this.raf);
    const token = this.generation;
    const { prefs, verses, editions, tafsirs, error } = this.options();
    const verse = verses[this.n-1];
    const next = afterVerse(this.plan,this.n);
    this.update({ word:null });
    for (const kind of ["Translation","Tafsir"]) {
      if (!prefs["speak"+kind]) continue;
      // Never read another selected author when the primary edition is missing.
      // A grouped passage is spoken at its anchor, or once if playback starts inside it.
      const primary=prefs.translations?.[0];
      if(kind==="Translation" && primary===1014 && verse.muyassar &&
          this.n!==verse.muyassar.first && this.n!==this.plan.from) continue;
      this.update({ phase:kind });
      try {
        const translation = kind === "Translation";
        const item = translation
          ? verse.translations.find(t=>t.resource_id===primary) || (primary===1014 && verse.muyassar?.item)
          : await qurancom.tafsir(prefs.tafsir,verse.verse_key);
        if (token !== this.generation) return;
        const source = (translation ? editions : tafsirs).find(x=>x.id === item?.resource_id);
        if (!item?.text || !window.speechSynthesis) throw Error();
        const speech = new SpeechSynthesisUtterance(plain(item.text));
        const code = source?.slug?.split("-")[0];
        if (code?.length === 2) speech.lang = code;
        speech.volume = prefs.volume;
        speech.rate = prefs.speed;
        this.speaking = true;
        await new Promise((resolve,reject) => {
          speech.onend = resolve;
          speech.onerror = reject;
          window.speechSynthesis.speak(speech);
        });
      } catch {
        if (token === this.generation) error(kind + " narration unavailable");
      }
      if (token !== this.generation) return;
      this.speaking = false;
    }
    if (!next || (this.sleep==="end" && this.n===this.plan.to && next.round>this.plan.round)) {
      const timed=!!this.sleep;
      this.stop();
      if (!timed && this.continuous && this.options().prefs.autoNext) this.options().onNext?.();
      return;
    }
    this.plan = next;
    if (next.delay) {
      this.update({ phase:"Interval" });
      this.timer = setTimeout(() => this.load(next.next),next.delay * 1000);
    } else this.load(next.next);
  }
}
