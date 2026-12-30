import {useEffect,useRef,useState} from "react";
import {Headphones} from "lucide-react";
import {qurancom} from "../../lib/qurancom";
import {audioUrl} from "./reader";

export default function PlayAyah({verse,reciter}){
  const [state,set]=useState("");
  const audio=useRef(null);
  useEffect(()=>()=>{const old=audio.current;audio.current=null;old?.pause();},[verse]);
  async function play(){
    if(audio.current){audio.current.pause();audio.current=null;set("");return;}
    const player=new Audio();
    audio.current=player;
    set("Loading…");
    try{
      const src=audioUrl((await qurancom.verseAudio(verse,reciter))?.url);
      if(!src)throw Error();
      if(audio.current!==player)return;
      player.onerror=()=>{if(audio.current===player){audio.current=null;set("Retry audio");}};
      player.src=src;
      player.onended=()=>{if(audio.current===player){audio.current=null;set("");}};
      await player.play();
      if(audio.current===player)set("Stop");
    }catch{if(audio.current===player){audio.current=null;set("Retry audio");}}
  }
  return <button aria-label={(state||"Listen to")+" "+verse} onClick={play}><Headphones/>{state||"Listen"}</button>;
}
