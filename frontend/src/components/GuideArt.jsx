function Kaaba({x,y}) {
  return <g transform={"translate("+x+" "+y+")"}>
    <path fill="#17282c" d="M-20 12v-28l21-5 19 6v28L0 19Z"/>
    <path fill="#33474a" d="M-20 12v-28l21-5v40Z"/>
    <path fill="#ebbd71" d="M-20-11l21-5 19 6v3L1-13l-21 5ZM6-5l6 2V9L6 7Z"/>
  </g>;
}

export default function GuideArt({kind}) {
  if(kind==="sai") return <svg viewBox="0 0 320 120" role="img" aria-label="Start at Safa. Odd lengths end at Marwah, even lengths at Safa. Finish at Marwah after length seven.">
    <path fill="#ecd49d" d="M0 96L27 46 48 62 72 96ZM240 96L279 41 320 96Z"/>
    <path fill="#daac65" d="M0 96L27 46 34 82 52 96ZM240 96L279 41 264 84 300 96Z"/>
    <g fill="currentColor" fontSize="13" fontWeight="600" textAnchor="middle">
      <text x="36" y="113">Safa</text><text x="281" y="113">Marwah</text>
      <text x="160" y="25">1 · 3 · 5 · 7</text><text x="160" y="95">2 · 4 · 6</text>
    </g>
    <path fill="none" stroke="currentColor" strokeWidth="2" d="M54 40H264l-8-6m8 6-8 6M252 69H65l8 6m-8-6 8-6"/>
  </svg>;
  return <svg viewBox="0 0 340 125" className="w-full" role="img" aria-label={{
    hajj:"Route overview from Mina to Arafat, then Muzdalifah and back to Mina. Schematic only.",
    umrah:"Seven counterclockwise circuits around the Kaaba, keeping it on your left.",

  }[kind]}>
    <rect width="340" height="125" rx="16" fill="#faebcd"/>
    <circle fill="#f4c479" cx="284" cy="32" r="21"/>
    <path fill="#ead2a0" d="M0 78Q47 31 99 63T196 68T340 47V110H0Z"/>
    <path fill="#b0c1aa" d="M0 53Q52 60 99 88L225 79 284 53 340 71V110H0Z"/>
    <path fill="#31615a" d="M0 83Q57 56 144 83T340 74V107Q340 125 324 125H16Q0 125 0 109Z"/>
    {kind==="umrah" ? <>
      <ellipse cx="170" cy="62" rx="95" ry="46" fill="#fffaeb" stroke="#c9af73"/>
      <ellipse cx="170" cy="62" rx="79" ry="36" stroke="#21635c" strokeDasharray="4 4" strokeWidth="2" fill="none"/>
      <path d="M156 26l13-5v10ZM184 98l-13 5V93Z" fill="#21635c"/>
      <Kaaba x={170} y={60}/>
      <text x="208" y="68" fontSize="18" fontWeight="700" fill="#184842">×7</text>
    </> : <>
      <path d="M35 54L112 37 206 59 300 44" fill="none" stroke="#164943" strokeWidth="2.5" strokeDasharray="4 4"/>
      {["Mina","Arafat","Muzdalifah","Mina"].map((name,i)=>{
        const x=[35,112,206,300][i],y=[54,37,59,44][i];
        return <g key={i} textAnchor="middle" fontSize="13" fontWeight="600">
          <circle cx={x} cy={y} r="17" fill="#164943" stroke="#fff7e6" strokeWidth="2"/>
          <text x={x} y={y+5} fill="white">{i+1}</text><text x={x} y="110" fill="white">{name}</text>
        </g>;
      })}
    </>}
  </svg>;
}
