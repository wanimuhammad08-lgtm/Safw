// Treat a recognizer's output as a search query. Never use it to render a verse.
export function speechTokens(text){
  return text.normalize("NFKD").replace(/[\p{M}ـ\u06de\u06e9\u200c-\u200f]/gu,"").replace(/ٱ/g,"ا")
    .replace(/[ىی]/g,"ي").replace(/ک/g,"ك").replace(/الرحمان/g,"الرحمن").replace(/[\p{P}\s]+/gu," ").trim().split(" ").filter(Boolean);
}
export const tokenOf=word=>speechTokens(word.form).join("");
// Opening letters are a single printed word. Recognition can split their
// names across multiple final events, or return the written letters instead.
const letters={
  ا:["الف","alif"],ل:["لام","lam","laam"],م:["ميم","mim","meem"],
  ص:["صاد"],ر:["را","راء"],ك:["كاف"],ه:["ها","هاء"],ي:["يا","ياء"],
  ع:["عين"],ط:["طا","طاء"],س:["سين"],ح:["حا","حاء"],ق:["قاف"],ن:["نون"]
};
const openings=new Set([2,3,7,10,11,12,13,14,15,19,20,26,27,28,29,30,31,32,36,38,40,41,42,43,44,45,46,50,68]);
function namedLetters(word){
  const [s,n]=word.key.split(":").map(Number);
  return word.pos===1 && ((n===1 && openings.has(s)) || word.key==="42:2");
}
const sequences=new Map();
function spellings(word){
  const token=tokenOf(word);
  if(!sequences.has(token)){
    const forms=Array.from(token).reduce((parts,ch)=>parts.flatMap(part=>
      [ch,...(letters[ch]||[])].map(name=>part+name)),[""]);
    // A speech engine sometimes merges the final meem in لام with ميم.
    if(token.startsWith("الم"))for(const form of [...forms]){
      if(form.includes("لامميم"))forms.push(form.replace("لامميم","لاميم"));
    }
    sequences.set(token,new Set(forms));
  }
  return sequences.get(token);
}
// Accept spacing changes only at complete word boundaries. Never infer an
// omitted word from a later match, or accept a partial word as the whole.
function boundary(words,at,tokens,i){
  const word=words[at];
  if(!word)return null;
  const expected=tokenOf(word);
  if(tokens[i]===expected)return {length:1,used:1};
  // A joined transcript such as الحمدلله spans two printed words.
  let together=expected;
  for(let j=at+1;j<words.length && j<at+4 && tokens[i].startsWith(together);j++){
    together+=tokenOf(words[j]);
    if(tokens[i]===together)return {length:j-at+1,used:1};
  }
  // A recognizer can separate an article or conjunction from the next word.
  let part=tokens[i];
  for(let j=i+1;j<tokens.length && j<i+4 && expected.startsWith(part);j++){
    part+=tokens[j];
    if(part===expected)return {length:1,used:j-i+1};
  }
  if(i===tokens.length-1 && /^(و|ف|ب|ل|ال)$/u.test(part) && expected.startsWith(part))return {partial:true};
  return null;
}
const refuge=speechTokens("أعوذ بالله من الشيطان الرجيم");
function parseSpeech(words,text,intro,starting=false){
  const tokens=speechTokens(text);
  const said=[];
  const pending=i=>({said,carry:tokens.slice(i).join(" ")});
  let prelude=false;
  for(let i=0;i<tokens.length;i++){
    const here=words[said.length];
    // An initial invocation is optional and never earns a word.
    if(starting && i===0 && tokens[0]===refuge[0] && here && tokenOf(here)!==refuge[0]){
      const size=Math.min(tokens.length,refuge.length);
      if(refuge.slice(0,size).every((v,j)=>v===tokens[j])){
        if(size<refuge.length)return pending(i);
        prelude=true;i+=size-1;continue;
      }
    }
    // Only the unnumbered preface may be omitted. 1:1 is a scored ayah.
    if(here?.pos===1 && here.key.endsWith(":1") && !["1:1","9:1"].includes(here.key) && intro){
      const prefix=speechTokens(intro);
      if(prefix.length && tokens[i]===prefix[0]){
        const length=Math.min(prefix.length,tokens.length-i);
        if(prefix.slice(0,length).every((v,j)=>tokens[i+j]===v)){
          if(length<prefix.length)return pending(i);
          prelude=true;
          i+=prefix.length-1;
          continue;
        }
      }
    }
    if(here && namedLetters(here)){
      const valid=spellings(here);
      let candidate="",matched=false;
      for(let j=i;j<tokens.length && j<i+6;j++){
        candidate+=tokens[j].toLowerCase();
        if(valid.has(candidate)){
          said.push(tokenOf(here));i=j;matched=true;break;
        }
        if(!Array.from(valid).some(v=>v.startsWith(candidate)))break;
        if(j===tokens.length-1)return pending(i);
      }
      if(matched)continue;
    }
    const span=boundary(words,said.length,tokens,i);
    if(span?.partial)return pending(i);
    if(span){
      for(let j=0;j<span.length;j++)said.push(tokenOf(words[said.length]));
      i+=span.used-1;
      continue;
    }
    const units=here?.form.includes(" ")?speechTokens(here.form):[];
    if(units.length>1 && units[0]===tokens[i]){
      const length=Math.min(units.length,tokens.length-i);
      if(units.slice(0,length).every((unit,j)=>unit===tokens[i+j])){
        if(length<units.length)return pending(i);
        said.push(units.join(""));i+=units.length-1;continue;
      }
    }
    said.push(tokens[i]);
  }
  return {said,prelude};
}
const heardWords=(words,text)=>parseSpeech(words,text).said;
function matchedCount(words,heard){
  let count=0;
  while(count<heard.length && words[count] && heard[count]===tokenOf(words[count]))count++;
  return count;
}
export function prefixLength(words,text,intro){
  return matchedCount(words,parseSpeech(words,text,intro).said);
}
// A recognizer can end a segment before a confirming word arrives.
// Surface a comparison for the last word but never advance or score it.
export function unconfirmedEnding(words,text){
  const heard=heardWords(words,text);
  const i=heard.length-1;
  if(i<1 || !words[i] || words[i+1]?.key===words[i].key ||
     !/^[ء-ي]+$/u.test(heard[i]) || prefixLength(words,text)!==i)return null;
  const {key,pos,arabic}=words[i];
  return {key,pos,expected:arabic,heard:heard[i],kind:"Unconfirmed ending",pending:true};
}
// Align only at the selected position. A substitution or omission must be
// followed by an anchor. Keep uncertain trailing speech pending for the next result.
export function alignSpeech(words,text){
  return alignTokens(words,heardWords(words,text));
}
function alignTokens(words,said){
  if(!said.length || said.length>220 || !words.length || said.some(t=>!/^[ء-ي]+$/u.test(t)))return null;
  const target=words.slice(0,said.length+4).map(tokenOf);
  const n=said.length,m=target.length;
  const costs=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let j=0;j<=m;j++)costs[0][j]=j;
  for(let i=1;i<=n;i++){
    costs[i][0]=i;
    for(let j=1;j<=m;j++)costs[i][j]=Math.min(
      costs[i-1][j-1]+Number(said[i-1]!==target[j-1]),costs[i-1][j]+1,costs[i][j-1]+1);
  }
  const best=Math.min(...costs[n]);
  const possible=target.map((_,i)=>i+1).filter(j=>costs[n][j]===best && said[n-1]===target[j-1]);
  // Closely spaced differences often come from a poor transcript. Ask
  // for a shorter phrase instead of advancing or assigning several errors.
  if(best>Math.min(4,Math.floor(n/3)) || (best>=2 && best*5>=n) || possible.length!==1)return null;
  const end=possible[0];
  if(!best && n===1 && words.length>1 && !namedLetters(words[0]))return null;
  if(best && end<3)return null;
  const notes=[];
  let i=n,j=end,matches=0;
  while(i||j){
    if(i && j && said[i-1]===target[j-1]){i--;j--;matches++;continue;}
    const at=Math.max(0,j-1);
    const {key,pos,arabic}=words[at];
    if(i && j && costs[i][j]===costs[i-1][j-1]+1){
      notes.unshift({key,pos,kind:"Different word",expected:arabic,heard:said[i-1]});
      i--;j--;
    }else if(i && costs[i][j]===costs[i-1][j]+1){
      notes.unshift({key,pos,kind:"Extra word",expected:"",heard:said[i-1]});i--;
    }else{
      notes.unshift({key,pos,kind:"Missed word",expected:arabic,heard:""});j--;
    }
  }
  if(best && matches<2)return null;
  return {end,matches,notes};
}

// Only the uninterrupted, exact prefix may be revealed. An alignment
// can describe what was heard, but it never chooses how far to advance.
export function inspectPhrase(words,text,intro,starting=false){
  const {said:heard,carry,prelude}=parseSpeech(words,text,intro,starting);
  if(!words.length || (!heard.length && !carry && !prelude) || heard.length>220 || heard.some(t=>!/^[ء-ي]+$/u.test(t)))return null;
  const count=matchedCount(words,heard);
  if(count===heard.length || count===words.length)return carry?{count,carry}:{count};
  const w=words[count],spoken=heard[count];
  const aligned=alignTokens(words,heard);
  const extra=heard[count+1]===tokenOf(w);
  const skipped=words[count+1] && spoken===tokenOf(words[count+1]);
  const anchored=!!aligned?.notes?.length || extra || skipped;
  const kind=extra?"Extra word":skipped?"Missed word":anchored?"Different word":"Check this word";
  return {count,problem:{key:w.key,pos:w.pos,expected:w.arabic,heard:spoken,kind,pending:!anchored,source:w.audio}};
}
// Confidence is not calibrated across browsers. Check every final
// transcript against the selected passage. Weak differences stay unscored.
export function listenToPage({Recognition,local,onFinal,onInterim,onStop}){
  const mic=new Recognition();
  mic.lang="ar-SA";mic.interimResults=true;mic.continuous=true;mic.maxAlternatives=1;
  if(local){
    if(!("processLocally" in mic))throw Error();
    mic.processLocally=true;
    if(!mic.processLocally)throw Error();
  }
  let closed=false,processed=0,previous="",draft="";
  const leave=()=>stop("Listening stopped when you left the reader.");
  const hide=()=>{if(document.hidden)leave();};
  const timer=setTimeout(()=>stop("Two minutes complete. Tap the microphone to continue."),120000);
  function stop(reason="Listening paused."){
    if(closed)return;
    closed=true;clearTimeout(timer);
    window.removeEventListener("pagehide",leave);
    document.removeEventListener("visibilitychange",hide);
    mic.onresult=mic.onend=mic.onerror=null;
    try{mic.abort();}catch{/* already closed */}
    onStop(reason);
  }
  window.addEventListener("pagehide",leave);
  document.addEventListener("visibilitychange",hide);
  // Explicit pause and normal speech-service end can precede a final
  // result. Navigation, errors and cancellation always discard the draft.
  function finish(reason="Listening paused."){
    if(closed)return;
    const result=draft.trim()?onFinal(draft,true):null;
    stop(result||reason);
  }
  stop.finish=finish;
  mic.onresult=e=>{
    if(closed)return;
    const interim=[];
    // Some mobile engines replace the result list on each phrase.
    if(processed && e.results.length===1 && e.resultIndex===0 &&
       (!e.results[0].isFinal || e.results[0][0]?.transcript!==previous))processed=0;
    draft="";
    for(let i=processed;i<e.results.length;i++){
      const r=e.results[i],alt=r[0];
      if(!r.isFinal){interim.push(alt?.transcript||"");continue;}
      if(i!==processed || typeof alt?.transcript!=="string")return stop("Unclear speech. Please repeat the phrase.");
      processed++;
      previous=alt.transcript;
      if(!previous.trim())continue;
      const uncertain=!Number.isFinite(alt.confidence) || alt.confidence<0.85 || alt.confidence>1;
      const reason=onFinal(previous,uncertain);
      if(reason)return stop(reason);
    }
    draft=interim.join(" ");
    if(!closed)onInterim(draft);
  };
  mic.onend=()=>finish("Listening ended. Tap the microphone to continue.");
  mic.onerror=e=>stop(({"not-allowed":"Microphone access denied. Check browser permissions.",
    "no-speech":"No speech detected. Your place is unchanged.",
    "language-not-supported":"Arabic speech recognition is unavailable in this mode.",
    network:"Speech service unavailable. Try a recording or manual practice."})[e.error]||"Recognition unavailable. Check your speech settings.");
  try{mic.start();}catch{stop("Couldn’t start the microphone.");}
  return stop;
}

// Optional replay is scoped to one explicit listening session. Keep the
// complete clip because recognition events do not supply word timestamps.
export function listenWithReplay(options,ready){
  let closed=false,stream,recorder,cancel;
  const chunks=[];
  const hide=()=>{if(document.hidden)leave();};
  const leave=()=>stop("Listening stopped when you left the reader.");
  const timer=setTimeout(()=>stop("Microphone permission timed out."),15000);
  function release(){stream?.getTracks().forEach(track=>track.stop());}
  function stop(reason="Listening paused."){
    if(closed)return;
    closed=true;clearTimeout(timer);
    window.removeEventListener("pagehide",leave);
    document.removeEventListener("visibilitychange",hide);
    cancel?.();
    try{if(recorder?.state==="recording")recorder.stop();}catch{/* interrupted */}
    release();
    options.onStop(reason);
  }
  window.addEventListener("pagehide",leave);
  document.addEventListener("visibilitychange",hide);
  async function start(){
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      clearTimeout(timer);
      if(closed){release();return;}
      if(document.hidden){leave();return;}
      recorder=new MediaRecorder(stream);
      recorder.ondataavailable=event=>{if(event.data?.size)chunks.push(event.data);};
      recorder.onstop=()=>{
        if(!closed)stop("Recording ended.");
        if(chunks.length)ready(new Blob(chunks,{type:recorder.mimeType||chunks[0].type}));
      };
      recorder.onerror=()=>stop("Recording interrupted. Try without replay.");
      recorder.start();
      cancel=listenToPage({...options,onStop:stop});
    }catch{stop("Couldn’t record a replay. Check microphone access or try without replay.");}
  }
  stop.finish=()=>cancel?.finish?cancel.finish():stop();
  start();
  return stop;
}
