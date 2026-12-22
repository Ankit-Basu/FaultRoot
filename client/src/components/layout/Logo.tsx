/** A fault at ground level with roots below it, one of them lit. */
export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0">
        <rect width="32" height="32" rx="7" className="fill-soil-1" />
        <path d="M0 7a7 7 0 0 1 7-7h18a7 7 0 0 1 7 7v5H0z" className="fill-leaf" />
        <path
          d="M16 12c0 6-7 5-7 12M16 12c0 7 7 6 7 13M16 12v9"
          fill="none"
          className="stroke-root"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="16" cy="12" r="3.8" className="fill-destructive stroke-white" />
        <circle cx="23" cy="25" r="3" className="fill-marigold" />
      </svg>
      <span className="type-wide translate-y-px text-xl font-bold">FaultRoot</span>
    </span>
  );
}
