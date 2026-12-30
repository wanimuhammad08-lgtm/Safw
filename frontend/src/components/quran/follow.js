import {validKey} from "./studyData";

// Keys are used only for matching. Never render a transcript as Quran text.
function normalize(value){
  return value.replace(/[\p{M}ـ]/gu,"").replace(/[أإآٱ]/gu,"ا")
    .replace(/ى/gu,"ي").replace(/[\p{P}\s]+/gu," ").trim();
}
export function checkedRange(data,s,first,last){
  if(data?.source!=="quran-foundation" || data.script!=="imlaei" ||
     !Array.isArray(data.words) || !data.words.length || first>last || last-first>=10)return null;
  const seen=new Set(),words=[];
  let n=first,pos=0;
  for(const word of data.words){
    if(!word || !validKey(word.key) || typeof word.form!=="string" ||
       !Number.isSafeInteger(word.id) || word.id<1 || seen.has(word.id))return null;
    if(pos && word.key===s+":"+(n+1)){n++;pos=0;}
    if(word.key!==s+":"+n || word.pos!==++pos)return null;
    const token=normalize(word.form);
    if(!token)return null;
    seen.add(word.id);
    words.push({...word,token});
  }
  return n===last?words:null;
}

function confirmedSpeech(result){
  const alternative=result?.[0];
  if(!result?.isFinal || !Number.isFinite(alternative?.confidence) ||
     alternative.confidence<0.85 || alternative.confidence>1 ||
     typeof alternative.transcript!=="string" || alternative.transcript.length>1500)return "";
  return alternative.transcript.trim();
}
export function matchedEnd(words,cursor,result){
  return exactPhraseEnd(words,cursor,confirmedSpeech(result));
}

export function exactPhraseEnd(words,cursor,text){
  if(typeof text!=="string" || text.length>1500 || !Number.isInteger(cursor) || cursor<0 || cursor>=words.length)return cursor;
  const tokens=normalize(text).split(" ");
  if((tokens.length<2 && cursor!==words.length-1) || cursor+tokens.length>words.length || tokens.some(t=>!/^[ء-ي]+$/u.test(t)))return cursor;
  const same=start=>tokens.every((t,i)=>words[start+i]?.token===t);
  if(!same(cursor) || words.some((word,i)=>i!==cursor && word.token===tokens[0] && same(i)))return cursor;
  return cursor+tokens.length;
}

// A single, explicit session. No raw audio or transcript goes to Safw.
export function startFollowing({Recognition,words,initial,local,onPosition,onStop}){
  const mic=new Recognition();
  mic.lang="ar-SA";
  mic.continuous=true;
  mic.interimResults=false;
  mic.maxAlternatives=1;
  if(local){
    if(!("processLocally" in mic))throw Error();
    mic.processLocally=true;
    if(!mic.processLocally)throw Error();
  }
  let cursor=initial,closed=false,processed=0,timer,prefix="";
  function stop(reason="Stopped. Tap any word to resume there."){
    if(closed)return;
    closed=true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange",visibility);
    window.removeEventListener("pagehide",leave);
    mic.onend=mic.onerror=mic.onresult=null;
    try{mic.abort();}catch{/* Already ended. */}
    onStop(reason);
  }
  const leave=()=>stop("Listening stopped when you left the page.");
  const visibility=()=>{if(document.hidden)leave();};
  mic.onresult=e=>{
    if(closed)return;
    for(let i=Math.max(processed,e.resultIndex);i<e.results.length;i++){
      const result=e.results[i];
      if(!result.isFinal)break;
      if(i!==processed)return stop("Recognition was interrupted. Check your place.");
      processed=i+1;
      // Some recognizers send one final word per event. Hold an exact prefix
      // until it identifies a unique phrase. Never skip past uncertain speech.
      const heard=confirmedSpeech(result);
      if(!heard)
        return stop("Couldn’t confirm that phrase. Check your place or tap a word.");
      const phrase=prefix+heard;
      const next=exactPhraseEnd(words,cursor,phrase);
      if(next===cursor){
        const parts=normalize(phrase).split(" ");
        if(phrase.length<=1500 && cursor+parts.length<words.length &&
          parts.every((part,i)=>part && words[cursor+i]?.token===part)){
          prefix=phrase+" ";
          continue;
        }
        return stop("Couldn’t confirm that phrase. Check your place or tap a word.");
      }
      prefix="";
      onPosition(cursor,next);
      cursor=next;
      if(cursor===words.length)return stop("End of selection. Review the passage or start again.");
    }
  };
  mic.onerror=e=>stop(({"not-allowed":"Microphone permission denied. You can follow manually.",
    "no-speech":"No speech detected. Your place is unchanged.",
    "language-not-supported":"Arabic recognition is unavailable in this mode. Follow manually.",
    network:"Recognition lost its connection. Check your place."})[e.error] || "Speech recognition unavailable. Follow manually.");
  mic.onend=()=>stop("Listening ended. You can resume from your current word.");
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",leave);
  timer=setTimeout(()=>stop("Two-minute session ended. Check your place before continuing."),120000);
  try{mic.start();}catch{stop("Couldn’t start recognition. You can follow manually.");}
  return stop;
}
