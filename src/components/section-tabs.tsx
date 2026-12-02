import { navigate } from '@/app/router';
import { cn } from '@/lib/utils';

export interface SectionTab {
  label: string;
  href: string;
  active: boolean;
}

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring dark:bg-input/30';

/** Navigation secondaire d'une section : sélecteur natif sur mobile, onglets qui reviennent à la ligne au-delà. */
export function SectionTabs({ tabs, label = 'Sections' }: { tabs: SectionTab[]; label?: string }) {
  if (tabs.length === 0) return null;
  const current = tabs.find((tab) => tab.active) ?? tabs[0]!;

  return (
    <div>
      <label className="block md:hidden">
        <span className="sr-only">{label}</span>
        <select
          className={SELECT_CLASS}
          value={current.href}
          onChange={(event) => navigate(event.currentTarget.value)}
        >
          {tabs.map((tab) => (
            <option key={tab.href} value={tab.href}>
              {tab.label}
            </option>
          ))}
        </select>
      </label>

      <nav
        aria-label={label}
        className="hidden flex-wrap items-center gap-1 rounded-lg bg-muted p-1 text-muted-foreground md:flex"
      >
        {tabs.map((tab) => (
          <a
            key={tab.href}
            href={tab.href}
            aria-current={tab.active ? 'page' : undefined}
            className={cn(
              'inline-flex h-8 items-center rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors hover:text-foreground',
              tab.active && 'bg-background text-foreground shadow-sm dark:border dark:border-input dark:bg-input/30',
            )}
          >
            {tab.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
