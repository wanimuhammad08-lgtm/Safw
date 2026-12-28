// Re-encode locally to keep only mono speech samples. No filenames or metadata.
export function wave(samples) {
  const bytes=new ArrayBuffer(44+samples.length*2);
  const data=new DataView(bytes);
  const tag=(i,text)=>{for(const c of text) data.setUint8(i++,c.charCodeAt(0));};
  const u32=(i,n)=>data.setUint32(i,n,true);
  tag(0,"RIFF");u32(4,bytes.byteLength-8);tag(8,"WAVEfmt ");u32(16,16);
  data.setUint16(20,1,true);data.setUint16(22,1,true);
  u32(24,16000);u32(28,32000);
  data.setUint16(32,2,true);data.setUint16(34,16,true);
  tag(36,"data");u32(40,samples.length*2);
  samples.forEach((n,i)=>data.setInt16(44+i*2,Math.max(-1,Math.min(1,n))*32767,true));
  return new Blob([bytes],{type:"audio/wav"});
}

export async function prepareClip(file) {
  if(!file?.size || file.size>3000000) throw Error("Choose a short recording under 3 MB.");
  const decoder=new OfflineAudioContext(1,1,16000);
  const source=await decoder.decodeAudioData(await file.arrayBuffer());
  if(source.duration<0.25 || source.duration>12) throw Error("Use a clip between 0.25 and 12 seconds.");
  const render=new OfflineAudioContext(1,source.length,16000);
  const sound=render.createBufferSource();
  sound.buffer=source;
  sound.connect(render.destination);
  sound.start();
  return wave((await render.startRendering()).getChannelData(0));
}
