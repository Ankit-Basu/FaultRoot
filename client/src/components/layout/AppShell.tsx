import { MoonIcon, SearchIcon, SunIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useOutletContext } from 'react-router';
import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import { RecordChangeDialog } from '@/features/changes/RecordChangeDialog';
import { SendAlertDialog } from '@/features/incidents/SendAlertDialog';
import { useTheme } from '@/hooks/useTheme';
import { cn } from 'cn';
import { CommandPalette } from './CommandPalette';
import { Logo } from './Logo';

export type DialogName = 'alert' | 'change';

const PAGES = [
  { to: '/', label: 'Incidents' },
  { to: '/changes', label: 'Changes' },
  { to: '/services', label: 'Services' },
];

/** The header, plus the dialogs that can be opened from any page. */
export function AppShell() {
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [searching, setSearching] = useState(false);
  const { toggleTheme } = useTheme();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setSearching((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <header className="site-header glass z-40 mx-2 mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-3 py-2.5 sm:sticky sm:top-3 sm:mx-3 sm:gap-x-8 xl:mx-auto xl:w-full xl:max-w-[78.5rem]">
          <Link to="/" viewTransition aria-label="FaultRoot home" className="rounded-md">
            <Logo />
          </Link>
          <nav
            aria-label="Main"
            className="main-nav relative order-last flex w-full gap-1 sm:order-none sm:w-auto"
          >
            {PAGES.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                viewTransition
                className={({ isActive }) =>
                  cn(
                    'relative rounded-lg px-3 py-1.5 font-medium transition-colors',
                    isActive
                      ? 'text-secondary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              className="max-sm:hidden"
              aria-label="Search (Ctrl K)"
              title="Search (Ctrl K)"
              onClick={() => setSearching(true)}
            >
              <SearchIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Switch between light and dark"
              title="Switch between light and dark"
              onClick={toggleTheme}
            >
              <SunIcon className="hidden dark:block" />
              <MoonIcon className="dark:hidden" />
            </Button>
            <Button variant="secondary" onClick={() => setDialog('alert')}>
              Send test alert
            </Button>
          </div>
        </header>
        <main id="main" className="grow">
          <Outlet context={setDialog satisfies OpenDialog} />
        </main>
        <footer className="mx-auto w-full max-w-7xl px-4 pt-4 pb-8 text-sm text-muted-foreground sm:px-6">
          FaultRoot, a project by{' '}
          <a
            href="https://github.com/Ankit-Basu"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Ankit Basu
          </a>
        </footer>
        <SendAlertDialog
          open={dialog === 'alert'}
          onOpenChange={(open) => setDialog(open ? 'alert' : null)}
        />
        <RecordChangeDialog
          open={dialog === 'change'}
          onOpenChange={(open) => setDialog(open ? 'change' : null)}
        />
        <ScrollRestoration />
        <CommandPalette open={searching} onOpenChange={setSearching} onOpenDialog={setDialog} />
      </div>
    </TooltipProvider>
  );
}

type OpenDialog = (name: DialogName) => void;

/** Lets a page open one of the shared dialogs. */
export const useOpenDialog = () => useOutletContext<OpenDialog>();
