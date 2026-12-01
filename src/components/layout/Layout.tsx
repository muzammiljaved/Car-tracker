import { NavLink, Outlet } from 'react-router-dom';
import { HomeIcon, StarIcon, WalletIcon, WrenchIcon } from '@/components/ui/icons';

const NAV_ITEMS = [
  { to: '/', label: 'Home', Icon: HomeIcon },
  { to: '/maintenance', label: 'Maintenance', Icon: WrenchIcon },
  { to: '/wishlist', label: 'Wishlist', Icon: StarIcon },
  { to: '/finances', label: 'Finances', Icon: WalletIcon },
];

/**
 * Shared page frame. The current page renders inside <Outlet />.
 * - Tablet/desktop (sm and up): links in the top header.
 * - Phone: a fixed bottom tab bar, like a native app, within thumb reach.
 */
export default function Layout() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <span className="font-semibold tracking-tight text-white">
            Car<span className="text-accent">Tracker</span>
          </span>
          <nav aria-label="Main" className="hidden gap-1 sm:flex">
            {NAV_ITEMS.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-panel text-white'
                      : 'text-slate-400 hover:bg-panel/60 hover:text-slate-200'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Extra bottom padding on phones so content never hides behind the tab bar. */}
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-10">
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
      >
        <ul className="grid grid-cols-4">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-accent' : 'text-slate-400 active:text-slate-200'
                  }`
                }
              >
                <Icon className="size-6" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
