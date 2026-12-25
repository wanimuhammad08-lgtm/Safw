import { Link } from "react-router-dom";
import { Compass, ChevronRight, Navigation2 } from "lucide-react";
import { useQibla } from "@/lib/useCompass";

export function QiblaPreview({place,choose}) {
  const {bearing,deviceHeading,live,instruction,needsCalibration,action,enableCompass,message} = useQibla(place);
  const angle = bearing - (live ? deviceHeading : 0);
  const prompt = !place ? "Set location" : action;
  return <div className="cream mini-qibla">
    <Link to="/more/qibla">
      <div className={prompt ? "has-action" : ""}>
        <span className="mini-label"><Compass size={17}/> Qibla <ChevronRight size={14}/></span>
        {place && <strong>{live ? needsCalibration ? "Calibrate compass" : instruction : bearing.toFixed(1)+"° from north"}</strong>}
        {live && <small>{needsCalibration ? "Move in a figure eight" : "Hold your phone flat"}</small>}
        {place && !live && message !== "North-up view" && <small>{message}</small>}
      </div>
      <svg className="mini-dial" width="104" height="104" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="44" stroke="#ecd7a5" strokeWidth="12" strokeDasharray="0.8 3.52" fill="none"/>
      {place && <g className="turn" style={{transform:"rotate("+angle+"deg)"}}>
        <path d="M60 39L52 60H68Z" fill="#162a2c"/>
        <circle cx="60" cy="16" r="14" fill="#287974"/>
        <g transform={"rotate("+(-angle)+" 60 16)"} fill="#fff4d8">
          <path d="M53 12L60 9 67 12V20L60 23 53 20Z"/><path d="M53 15L60 12 67 15" stroke="#287974" strokeWidth="1.5" fill="none"/>
        </g>
      </g>}
      <circle cx="60" cy="60" r="7" stroke="#162a2c" fill="#fff6e5" strokeWidth="2"/>
      </svg>
    </Link>
    {prompt && <button onClick={place ? enableCompass : choose}><Navigation2 size={14}/>{prompt}</button>}
  </div>;
}
