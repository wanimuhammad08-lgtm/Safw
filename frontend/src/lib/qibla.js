export const KAABAH = { lat: 21.4225, lng: 39.8262 };

// ─── Math helpers (no API needed — pure trigonometry) ─────────────────────────
export function calculateQibla(lat, lng) {
  const φ1 = (lat * Math.PI) / 180;
  const φ2 = (KAABAH.lat * Math.PI) / 180;
  const Δλ = ((KAABAH.lng - lng) * Math.PI) / 180;
  const x = Math.sin(Δλ);
  const y = Math.cos(φ1) * Math.tan(φ2) - Math.sin(φ1) * Math.cos(Δλ);
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}
