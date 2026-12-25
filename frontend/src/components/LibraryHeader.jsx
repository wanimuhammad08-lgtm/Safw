import { Search, X } from "lucide-react";

export function LibraryHeader({ title, arabic, searching, onSearch }) {
  return (
    <header className="sf-library-heading">
      <h1>{title}</h1>
      <span lang="ar" dir="rtl">{arabic}</span>
      {onSearch && (
        <button type="button" aria-expanded={searching}
          aria-label={searching ? "Close search" : "Search " + title} onClick={onSearch}>
          {searching ? <X /> : <Search />}
        </button>
      )}
    </header>
  );
}
