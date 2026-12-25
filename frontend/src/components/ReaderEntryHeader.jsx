function Rosette() {
  return (
    <svg className="star" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path
        d="M18 1 23 6 30 6 30 13 35 18 30 23 30 30 23 30 18 35 13 30 6 30 6 23 1 18 6 13 6 6 13 6Z"
        fill="var(--paper)"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path d="M18 6 Q18 18 30 18Q18 18 18 30Q18 18 6 18Q18 18 18 6Z" fill="currentColor" />
      <circle cx="18" cy="18" r="2" fill="var(--paper)" />
    </svg>
  );
}

export default function ReaderEntryHeader({ title, children }) {
  return (
    <header className="row">
      <div className="labels">
        <Rosette />
        <h2>{title}</h2>
      </div>
      <div className="actions">{children}</div>
    </header>
  );
}
