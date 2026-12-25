import { useQibla } from "@/lib/useCompass";
import { Navigation2 } from "lucide-react";
import { usePlace } from "@/components/PrayerLocation";
import { KAABAH } from "@/lib/qibla";

function distanceToKaabah(lat, lng) {
  const R = 6371;
  const φ1 = (lat * Math.PI) / 180;
  const φ2 = (KAABAH.lat * Math.PI) / 180;
  const Δφ = ((KAABAH.lat - lat) * Math.PI) / 180;
  const Δλ = ((KAABAH.lng - lng) * Math.PI) / 180;
  const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getCompassLabel(deg) {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}

// ─── SVG Compass ──────────────────────────────────────────────────────────────
function QiblaCompass({ qiblaBearing, deviceHeading }) {
  // Fix: The NEEDLE rotates to qibla bearing. The RING counter-rotates by device heading.
  // This means the needle always points to real-world Qibla direction.
  const ringRotation = deviceHeading !== null ? -deviceHeading : 0;

  return (
    <div className="relative flex items-center justify-center" style={{ width: 280, height: 280 }}>
      {/* Outer glow */}
      <div className="absolute inset-0 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(23,139,80,0.08) 0%, transparent 70%)" }} />

      {/* Rotating compass ring (responds to device heading) */}
      <div className="absolute inset-0"
        style={{
          transform: `rotate(${ringRotation}deg)`,
          transition: deviceHeading === null ? undefined : "transform .15s linear",
        }}
      >
        <svg viewBox="0 0 280 280" width="280" height="280">
          {/* Background circle */}
          <circle cx="140" cy="140" r="134" fill="hsl(var(--card))" stroke="hsl(var(--border))" strokeWidth="1.5" />

          {/* Tick marks */}
          {Array.from({ length: 72 }).map((_, i) => {
            const angle = i * 5;
            const rad = (angle * Math.PI) / 180;
            const isMajor = i % 18 === 0;
            const isMid = i % 6 === 0;
            const outer = 132;
            const len = isMajor ? 14 : isMid ? 9 : 5;
            const x1 = 140 + (outer - len) * Math.sin(rad);
            const y1 = 140 - (outer - len) * Math.cos(rad);
            const x2 = 140 + outer * Math.sin(rad);
            const y2 = 140 - outer * Math.cos(rad);
            return (
              <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={isMajor ? "hsl(var(--foreground))" : "#aa905f"}
                strokeWidth={isMajor ? 2.5 : isMid ? 1.7 : 1}
                opacity={isMajor ? 1 : 0.8}
              />
            );
          })}

          {/* Cardinal labels */}
          {[
            { label: "N", angle: 0, size: 15, weight: "bold", fill: "#0b564a" },
            { label: "E", angle: 90, size: 11, weight: "600", fill: "hsl(var(--muted-foreground))" },
            { label: "S", angle: 180, size: 11, weight: "600", fill: "hsl(var(--muted-foreground))" },
            { label: "W", angle: 270, size: 11, weight: "600", fill: "hsl(var(--muted-foreground))" },
          ].map(({ label, angle, size, weight, fill }) => {
            const rad = (angle * Math.PI) / 180;
            return (
              <text key={label}
                x={140 + 112 * Math.sin(rad)} y={140 - 112 * Math.cos(rad)}
                textAnchor="middle" dominantBaseline="central"
                fontSize={size} fontWeight={weight} fill={fill}
                fontFamily="'Outfit', system-ui, sans-serif"
              >{label}</text>
            );
          })}

          {/* North triangle */}
          <polygon points="140,8 135,20 145,20" fill="#0b564a" />
        </svg>

        {/* Qibla needle (attached to the rotating ring so it points to absolute Qibla) */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div style={{ transform: `rotate(${qiblaBearing}deg)`, transformOrigin: "center center", width: "100%", height: "100%", position: "absolute" }}>
            <svg viewBox="0 0 280 280" width="280" height="280" style={{ position: "absolute", inset: 0 }}>
              <path d="M140 43 L156 140 L140 132 L124 140 Z" fill="#074b40"/>
              <path d="M140 43 V132 L124 140 Z" fill="#238272"/>
              <path d="M140 221 L156 140 L140 148 L124 140 Z" fill="#deb66d"/>
              <path d="M140 221 V148 L124 140 Z" fill="#efd8a9"/>
            </svg>
          </div>
        </div>
      </div>

      {/* Center Ka'bah */}
      <div className="absolute flex items-center justify-center rounded-full border-2 z-10"
        style={{
          width: 52, height: 52,
          background: "hsl(var(--card))",
          borderColor: "rgba(23,139,80,0.3)",
          boxShadow: "0 0 0 6px hsl(var(--card))",
        }}
      >
        <img src="/art/qibla.svg" className="w-11 -translate-x-2" alt="Kaaba"/>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function QiblaDirection() {
  const {place,picker,dialog,choose} = usePlace();
  const {location,bearing:qiblaBearing,deviceHeading,live,instruction,needsCalibration,action,enableCompass,message} = useQibla(place);
  const distance = location ? distanceToKaabah(location.lat, location.lng) : 0;
  const compassLabel = getCompassLabel(qiblaBearing);
  return <div className="mx-auto max-w-xl sf-qibla">
    {dialog}
    <div className="page-heading"><h1>Qibla direction</h1>{picker}</div>
    {!location ? <div className="cream flex flex-col items-center gap-5 p-8 text-center">
      <img src="/art/qibla.svg" alt="" width="96" className="-translate-x-4"/>
      <p>Choose a location to find the direction of the Kaaba.</p>
      <button className="dg-button" onClick={choose}>Set location</button>
    </div> : <>
      <div className="cream flex flex-col items-center gap-3 py-6 text-center">
        <div><p className="text-3xl font-semibold tabular-nums">{qiblaBearing.toFixed(1)}° {compassLabel}</p>
          <p className="mt-1 text-sm text-muted-foreground">Clockwise from true north</p>
        </div>
        <QiblaCompass qiblaBearing={qiblaBearing} deviceHeading={deviceHeading}/>
        <div className="px-5 text-sm">
          {action && <button className="dg-button mx-auto mb-3" onClick={enableCompass}><Navigation2 size={17}/>{action}</button>}
          {live ? <>
            <strong>{needsCalibration ? "Calibrate your compass" : instruction}</strong>
            <p>{needsCalibration ? "Move your phone in a figure eight, away from metal." : "Hold your phone flat, away from metal."}</p>
          </> : <>
            <strong>{message}</strong>
            <p className="mt-1">Align N with true north, then follow the green arrow.</p>
          </>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 border-b py-5 text-sm">
        <span>Distance to the Kaaba</span><strong>{Math.round(distance).toLocaleString()} km</strong>
      </div>
    </>}
  </div>;
}
