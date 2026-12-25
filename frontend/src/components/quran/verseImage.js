// Typeset the verified verse as text. Measure complete words so joining forms
// and vowel marks are never broken by a line boundary.
const palettes={
  jade:["#073c35","#fff9e8","#e5c78d"],
  sand:["#fff3d8","#203c35","#805825"],
  night:["#132230","#f4f1e8","#98d8c9"]
};
export async function verseImage({theme,arabic,translation,author,label}) {
  const canvas=document.createElement("canvas");
  const ctx=canvas.getContext("2d");
  const [paper,ink,accent]=palettes[theme];
  const rows=[];
  const typeset=async (value,font,height,color,dir="ltr")=>{
    if(!value)return;
    await document.fonts.load(font,value);
    ctx.font=font;
    let line="";
    const add=()=>rows.push({line,font,height,color,dir});
    for(const word of value.split(/\s+/)){
      if(ctx.measureText(word).width>884)throw Error("Text too wide");
      const next=line?line+" "+word:word;
      if(ctx.measureText(next).width>884){add();line=word;}
      else line=next;
    }
    if(line)add();
    rows.push({height:36});
  };
  await typeset(label,"600 32px sans-serif",52,accent);
  await typeset(arabic,'58px "Noto Naskh Arabic", serif',118,ink,"rtl");
  await typeset(translation,"38px sans-serif",62,ink,/^[^\p{Letter}]*[\u0590-\u08ff]/u.test(translation)?"rtl":"ltr");
  await typeset(author,"28px sans-serif",46,accent);
  await typeset("Safw   ·   Quran Foundation","26px sans-serif",48,accent);
  const total=rows.reduce((h,row)=>h+row.height,0);
  if(total>7800) throw Error("Image too tall");
  canvas.width=1080;
  canvas.height=Math.max(1080,total+160);
  ctx.fillStyle=paper;
  ctx.fillRect(0,0,1080,canvas.height);
  ctx.strokeStyle=accent;
  ctx.lineWidth=2;
  ctx.strokeRect(36,36,1008,canvas.height-72);
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  let y=(canvas.height-total)/2+18;
  for(const {line,font,height,color,dir} of rows){
    if(line){
      ctx.direction=dir;
      ctx.font=font;
      ctx.fillStyle=color;
      ctx.fillText(line,540,y+height/2);
    }
    y+=height;
  }
  return new Promise((resolve,reject)=>canvas.toBlob(file=>file?resolve(file):reject(Error("Image unavailable")),"image/png"));
}
