function guestHeaders() {
  const key = "deenguide:history-key";
  let value = localStorage.getItem(key);
  if (!value) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    value = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(key, value);
  }
  return { "X-History-Key": value };
}

export function privateHeaders(session) {
  return session ? { Authorization: "Bearer " + session.access_token } : guestHeaders();
}
