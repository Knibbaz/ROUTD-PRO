import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { SECONDARY_BUTTON } from '../bureau/ui';

/** The agency bar's search: it shows the matching trips. Only where the bar has room. */
export function BureauSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  return (
    <form
      role="search"
      className="hidden min-[1440px]:block"
      onSubmit={(event) => {
        event.preventDefault();
        void navigate(`/bureau/reizen?zoek=${encodeURIComponent(query)}`);
      }}
    >
      <label className="flex h-9 items-center gap-2 rounded-full border border-edge-faint bg-surface-input px-3 focus-within:ring-2 focus-within:ring-accent">
        <Search size={14} className="text-content-faint" aria-hidden />
        <input
          type="search"
          aria-label="Zoek op reis of reiziger"
          placeholder="Zoek op reis of reiziger"
          className="w-48 bg-transparent text-body text-content outline-none"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
    </form>
  );
}

/** A traveller of an agency can still plan a trip of their own. */
export function PlanOwnTrip() {
  return (
    <Link to="/dashboard?create=1" aria-label="Zelf een reis plannen" className={SECONDARY_BUTTON}>
      <Plus size={15} aria-hidden />
      <span className="hidden xl:inline">Zelf een reis plannen</span>
    </Link>
  );
}
