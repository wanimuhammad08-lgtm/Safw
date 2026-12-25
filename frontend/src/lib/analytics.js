import { supabase } from './supabase';

function sessionIdentifier() {
  try {
    const key = "deenguide_session_id";
    let id = sessionStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return null;
  }
}

// Soft rate limiting: Prevent duplicate exact events within 5 seconds
const RECENT_EVENTS = new Set();

export const trackEvent = async (eventType, feature, metadata = {}) => {
  try {
    const sessionId = sessionIdentifier();
    if (!sessionId) return;
    const eventKey = `${eventType}_${feature}_${JSON.stringify(metadata)}`;
    
    if (RECENT_EVENTS.has(eventKey)) return;
    RECENT_EVENTS.add(eventKey);
    setTimeout(() => RECENT_EVENTS.delete(eventKey), 5000);

    // Fetch current user if available (don't block if not)
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id || null;

    // Fire and forget insert
    await supabase.from('analytics_events').insert({
      user_id: userId,
      session_id: sessionId,
      event_type: eventType,
      feature: feature,
      metadata: metadata,
    });
  } catch (error) {
    console.warn('Analytics tracking failed');
  }
};
