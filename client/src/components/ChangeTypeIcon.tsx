import {
  DatabaseIcon,
  FlagIcon,
  RocketIcon,
  ServerIcon,
  SlidersHorizontalIcon,
  type LucideIcon,
} from 'lucide-react';
import type { ChangeType } from '@/api/types';

const ICONS: Record<ChangeType, LucideIcon> = {
  deploy: RocketIcon,
  config: SlidersHorizontalIcon,
  migration: DatabaseIcon,
  infrastructure: ServerIcon,
  feature_flag: FlagIcon,
};

/** Decorative: the kind of change is always written next to it. */
export function ChangeTypeIcon({ type }: { type: ChangeType }) {
  const Icon = ICONS[type];
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
      <Icon aria-hidden className="size-5" strokeWidth={1.8} />
    </span>
  );
}
