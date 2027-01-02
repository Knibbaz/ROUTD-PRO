import {
  BookCopy,
  Briefcase,
  Building2,
  FileText,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Map,
  Users,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { buildNavItems, type NavItemDef } from '../../components/Layout/navItems';
import { useTranslation } from '../../i18n';
import type { ManagedNavigation, ManagedShell, ManagedShellItem } from '../../managed';
import { useAddonStore } from '../../store/addonStore';
import { useAuthStore } from '../../store/authStore';
import { usePluginStore } from '../../store/pluginStore';
import { BureauSearch, PlanOwnTrip } from './actions';
import { AgencyBrand, RoutdLogo } from './brand';
import { useRoutdContext } from './useRoutdContext';

const ADVISER_TABS: ManagedShellItem[] = [
  { id: 'overzicht', to: '/bureau', label: 'Overzicht', icon: LayoutDashboard, dock: true },
  { id: 'voorstellen', to: '/bureau/voorstellen', label: 'Voorstellen', icon: FileText },
  { id: 'reizen', to: '/bureau/reizen', label: 'Reizen', icon: Map, dock: true },
  { id: 'taken', to: '/bureau/taken', label: 'Taken', icon: ListChecks },
  { id: 'reizigers', to: '/bureau/reizigers', label: 'Reizigers', icon: Users, dock: true },
  { id: 'standaardreizen', to: '/bureau/standaardreizen', label: 'Standaardreizen', icon: BookCopy },
];

const ADVISER_MENU: ManagedShellItem[] = [
  { id: 'instellingen', to: '/bureau/instellingen', label: 'Bureau en huisstijl', icon: Building2 },
  { id: 'eigen-reizen', to: '/dashboard', label: 'Mijn eigen reizen', icon: Briefcase },
];

const TRAVELLER_TABS: ManagedShellItem[] = [
  { id: 'dashboard', to: '/dashboard', label: 'Mijn reizen', icon: Briefcase, dock: true },
  { id: 'voorstellen', to: '/voorstellen', label: 'Voorstellen', icon: FileText, dock: true },
  { id: 'documenten', to: '/documenten', label: 'Documenten', icon: FolderOpen, dock: true },
];

/**
 * The navigation an account gets from its place at a travel agency: an adviser
 * the agency's own bar, a client of an agency the traveller's, anyone else the
 * built-in one under the ROUTD logo.
 */
export function useRoutdShell(): ManagedShell {
  const userId = useAuthStore((s) => s.user?.id);
  const knownFor = useRoutdContext((s) => s.userId);
  const known = useRoutdContext((s) => s.context);
  const load = useRoutdContext((s) => s.load);
  const addons = useAddonStore((s) => s.addons);
  const plugins = usePluginStore((s) => s.plugins);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    if (userId !== undefined) void load(userId);
  }, [userId, pathname, load]);

  const context = userId !== undefined && knownFor === userId ? known : null;
  const advising = context?.advising ?? null;

  // An adviser opens the app on their agency's overview, once per browser tab:
  // afterwards "Mijn eigen reizen" leads to the dashboard as usual.
  useEffect(() => {
    if (!advising) return;
    const key = `routd_landed_${userId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    if (pathname === '/dashboard' && !search) void navigate('/bureau', { replace: true });
  }, [advising, userId, pathname, search, navigate]);

  // The enabled addons and plugin pages, which stay reachable under either bar.
  const extras: NavItemDef[] = useMemo(
    () =>
      buildNavItems(
        addons.filter((a) => a.type === 'global' && a.enabled),
        plugins.filter((p) => p.type === 'page'),
        t
      ).filter((item) => item.id !== 'dashboard'),
    [addons, plugins, t]
  );

  if (advising) {
    const onClients = pathname === '/bureau/reizigers';
    const nav: ManagedNavigation = {
      tabs: ADVISER_TABS,
      menu: [...ADVISER_MENU, ...extras],
      actions: <BureauSearch />,
      // On the agency's own screens the "+" makes an agency trip or a client.
      create: pathname.startsWith('/bureau')
        ? {
            label: onClients ? 'Reiziger toevoegen' : 'Nieuwe reis',
            run: () => void navigate(onClients ? '/bureau/reizigers?create=1' : '/bureau/reizen?create=1'),
          }
        : undefined,
    };
    return { brand: (compact) => <AgencyBrand agency={advising.agency} compact={compact} />, nav };
  }

  const brand = () => <RoutdLogo />;
  if (!context?.clientOf.length) return { brand, nav: null };

  const atlas = extras.filter((item) => item.id === 'atlas');
  return {
    brand,
    nav: {
      tabs: [...TRAVELLER_TABS, ...atlas],
      menu: extras.filter((item) => item.id !== 'atlas'),
      actions: <PlanOwnTrip />,
    },
  };
}
