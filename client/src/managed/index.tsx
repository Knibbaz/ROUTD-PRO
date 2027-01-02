import { Suspense, type ReactElement } from 'react'
import { Building2, type LucideIcon } from 'lucide-react'
import type { NavItemDef } from '../components/Layout/navItems'
import { lazyWithRetry } from '../utils/lazyWithRetry'

// ROUTD: the travel agency screens (client/src/routd/).
const RoutdBureauPage = lazyWithRetry(() => import('../routd/bureau/BureauPage'))
const RoutdAgenciesTab = lazyWithRetry(() => import('../routd/admin/RoutdAgenciesTab'))
const ComingSoon = lazyWithRetry(() => import('../routd/shell/ComingSoon'))

// ROUTD: the navigation of advisers and their travellers.
export { useRoutdShell as useManagedShell } from '../routd/shell/useRoutdShell'

export interface ManagedShellItem extends NavItemDef {
  /** In the phone's dock; the others sit under More there. */
  dock?: boolean
}

export interface ManagedNavigation {
  /** The top bar's destinations, in order. */
  tabs: ManagedShellItem[]
  /** Further destinations: the user menu on desktop, More on a phone. */
  menu: ManagedShellItem[]
  /** Extra controls on the right of the top bar. */
  actions?: ReactElement
  /** The "+" of phone and tablet, where it differs from the built-in one. */
  create?: { label: string; run: () => void; upload?: boolean }
}

export interface ManagedShell {
  /** The logo of the top bar. `compact` on a trip page, which has little room. */
  brand: (compact: boolean) => ReactElement
  /** Replaces the built-in destinations; null keeps them. */
  nav: ManagedNavigation | null
}

/**
 * The attachment point for surfaces that only exist on a centrally administered
 * install.
 *
 * Empty here, and empty in every build of this repository. An installation whose
 * operator ships additional screens replaces this file at build time; nothing
 * else in the client changes, because everything below reads from these two
 * exports rather than naming a screen directly.
 *
 * Why it is a file and not a plugin: what belongs here is not a third-party
 * extension living behind a sandbox boundary. It is part of the product for the
 * people who get that product operated for them, and it needs the same
 * components, the same tokens and the same overlays as everything around it. A
 * frame cannot open a dialog past its own edge.
 *
 * Two rules keep this honest:
 *  - Never import from here conditionally at a call site. The arrays are always
 *    read, and they are simply empty, so the public build takes exactly the same
 *    code path as any other.
 *  - Nothing here may be required for TREK to work. Everything below is
 *    additive: routes that are not registered, nav entries that are not shown.
 */

export interface ManagedRoute {
  /** Router path, e.g. `/subscription`. Must not collide with an existing one. */
  path: string
  /** Rendered inside the app's ProtectedRoute wrapper, like every other screen. */
  element: ReactElement
  /**
   * Refuse the route to anyone but an admin, the same way /admin does.
   *
   * Hiding the nav entry is not access control — the path is still typeable, and
   * a screen about how the install is run should not open for a traveller who
   * was invited to one trip. Set this alongside `adminOnly` on the matching nav
   * entry; the two answer different questions.
   */
  adminOnly?: boolean
}

export interface ManagedNavItem {
  /** Stable id for React keys; prefixed by the consumer, so keep it bare. */
  id: string
  path: string
  label: string
  /** lucide-react, like every other icon in the app — see the theme README. */
  Icon: LucideIcon
  /**
   * Hide the entry from everyone but an admin.
   *
   * Not cosmetic. What attaches here is the operator's side of the install, and
   * a trip's other travellers are on this instance as guests of the person who
   * runs it — showing them an entry about how it is run is noise at best and
   * confusing at worst. The route behind it still checks for itself; this only
   * decides who is offered the door.
   */
  adminOnly?: boolean
}

/** Filter for the two nav bars. Exported so both apply the same rule. */
export function visibleManagedNavItems(isAdmin: boolean): ManagedNavItem[] {
  return managedNavItems.filter((item) => !item.adminOnly || isAdmin)
}

export interface ManagedAdminTab {
  /** Tab id, also the deep-link value of ?tab= on /admin. Keep it bare. */
  id: string
  label: string
  /** lucide-react, like every other icon in the app. */
  Icon: LucideIcon
  /**
   * Which group heading the tab sits under. The admin sidebar groups tabs and
   * requires a group's tabs to be contiguous, so this is appended to the end of
   * whichever group it names rather than inserted mid-list.
   */
  group?: 'users' | 'config' | 'integration' | 'maintenance'
  /** Rendered in the tab body. /admin already requires an admin to get here. */
  element: ReactElement
  /**
   * The same tab laid out for a phone, in the mobile admin's section picker.
   * Without it the phone shows `element`, which then has to hold up on a narrow
   * screen by itself.
   */
  mobileElement?: ReactElement
}

/** Extra protected routes. Spread into the router next to the built-in ones. */
export const managedRoutes: ManagedRoute[] = [
  // ROUTD: an adviser's overview, trips, clients and house style.
  { path: '/bureau', element: <RoutdBureauPage /> },
  { path: '/bureau/reizen', element: <RoutdBureauPage /> },
  { path: '/bureau/reizigers', element: <RoutdBureauPage /> },
  { path: '/bureau/instellingen', element: <RoutdBureauPage /> },
  // ROUTD: named in the navigation, still to be built.
  {
    path: '/bureau/voorstellen',
    element: (
      <ComingSoon
        title="Voorstellen"
        text="Straks maak je hier voorstellen met varianten en optionele onderdelen, en zie je wat de reiziger bekijkt."
      />
    ),
  },
  {
    path: '/bureau/taken',
    element: <ComingSoon title="Taken" text="Wat er per reis nog te boeken en te regelen is, op één plek." />,
  },
  {
    path: '/bureau/standaardreizen',
    element: <ComingSoon title="Standaardreizen" text="Je eigen voorbeeldreizen als start van een nieuw voorstel." />,
  },
  {
    path: '/voorstellen',
    element: (
      <ComingSoon title="Voorstellen" text="Straks zie je hier de reisvoorstellen van je reisbureau en geef je akkoord." />
    ),
  },
  {
    path: '/documenten',
    element: <ComingSoon title="Documenten" text="Straks staan je reisdocumenten en vouchers hier bij elkaar." />,
  },
]

/**
 * Extra tabs in Admin → the left sidebar.
 *
 * This is where a surface belongs when it is about the install rather than about
 * a trip: /admin is already behind an admin check, already grouped, and already
 * the place somebody looks when they want to change how their instance works.
 * A top-level nav entry would put it next to My Trips for a screen opened once
 * a month by one person.
 */
export const managedAdminTabs: ManagedAdminTab[] = [
  {
    id: 'routd-agencies',
    label: 'Reisbureaus',
    Icon: Building2,
    // The last group: extra tabs go after the built-in ones, so any other
    // group would get its heading a second time.
    group: 'maintenance',
    element: (
      <Suspense fallback={null}>
        <RoutdAgenciesTab />
      </Suspense>
    ),
  },
]

/** Extra entries for the desktop navbar and the mobile tab bar. */
export const managedNavItems: ManagedNavItem[] = []
