import type { RoutdBrand } from '@trek/shared';
import { Link } from 'react-router';
import icon from '../brand/icon.svg';
import wordmarkWhite from '../brand/logo-white.svg';
import wordmark from '../brand/logo.svg';

/** The ROUTD logo, for everyone who is not working for an agency. */
export function RoutdLogo() {
  return (
    <Link to="/dashboard" aria-label="ROUTD" className="flex flex-shrink-0 items-center gap-2">
      <img src={icon} alt="" className="size-6 rounded-md" />
      <img src={wordmark} alt="" className="hidden h-[15px] sm:block dark:sm:hidden" />
      <img src={wordmarkWhite} alt="" className="hidden h-[15px] dark:sm:block" />
    </Link>
  );
}

/** The square ROUTD mark, where the app shows its icon. */
export function RoutdMark({ className }: { className: string }) {
  return <img src={icon} alt="" className={className} />;
}

/** The foot of the user menu: the app and its version. */
export function RoutdVersion({ appVersion }: { appVersion: string }) {
  return (
    <div className="mt-1 flex justify-center border-t border-edge-faint pt-2">
      <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-surface-tertiary px-2.5 text-caption font-semibold text-content-muted">
        <RoutdMark className="size-3.5 rounded" />
        <span>ROUTD</span>
        <span>v{appVersion}</span>
      </span>
    </div>
  );
}

/** "Reisbureau Zon" → "RZ". */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase('nl'))
    .join('');
}

/** An adviser's top bar carries their own agency. `compact` drops the name, on a trip page. */
export function AgencyBrand({ agency, compact }: { agency: RoutdBrand; compact: boolean }) {
  return (
    <Link to="/bureau" aria-label={`${agency.name}, bureau-omgeving`} className="flex min-w-0 items-center gap-2.5">
      {agency.logo ? (
        <img src={agency.logo} alt="" className="h-8 max-w-24 flex-shrink-0 rounded-md object-contain" />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-8 flex-shrink-0 place-items-center rounded-lg bg-accent text-caption font-bold text-accent-text"
          style={agency.color ? { backgroundColor: agency.color } : undefined}
        >
          {initials(agency.name)}
        </span>
      )}
      {!compact && (
        <span className="hidden min-w-0 leading-tight lg:block">
          <span className="block max-w-44 truncate text-body font-semibold text-content">{agency.name}</span>
          <span className="block text-caption text-content-muted">Bureau-omgeving</span>
        </span>
      )}
    </Link>
  );
}
