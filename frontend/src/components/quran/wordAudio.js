// The CDN numbers spoken words, starting at 1. Some API audio_url values
// count pause signs as well, which can play a later word or return 404.
export function wordPath(key,position){
  if(!/^\d{1,3}:\d{1,3}$/.test(key) || !Number.isInteger(position) || position<1)return "";
  return "wbw/"+[...key.split(":"),position].map(n=>String(n).padStart(3,"0")).join("_")+".mp3";
}
export function wordAudio(verse,word){
  if(word.char_type_name!=="word")return "";
  return wordPath(verse.verse_key,word.position);
}
