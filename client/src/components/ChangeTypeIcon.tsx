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
export function ChangeTypeIcon({ type, className }: { type: ChangeType; className?: string }) {
  const Icon = ICONS[type];
  return <Icon aria-hidden className={className} strokeWidth={1.9} />;
}
