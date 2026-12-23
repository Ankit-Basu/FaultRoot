import { CheckIcon } from 'lucide-react';
import type { CoverageStatus, Incident, ServiceSummary, Suspect } from '@/api/types';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { coverageLabel, formatBefore, plural } from '@/lib/format';
import { cn } from 'cn';
import type { TreeNode } from './treeLayout';

interface Props {
  node: TreeNode;
  service: ServiceSummary;
  /** Null for services above the ground, whose own changes are not in question. */
  status: CoverageStatus | null;
  /** The changes on this service, most likely first. */
  suspects: Suspect[];
  incident: Incident;
  /** Shows the service as it was before the incident. */
  isBefore: boolean;
  isSelected: boolean;
  onSelect: (suspect: Suspect) => void;
}

/** One service in the tree. It is a button only when it has a suspect to show. */
export function ServiceNode(props: Props) {
  const { node, suspects, isSelected, onSelect } = props;
  const [topSuspect] = suspects;
  const content = (
    <>
      <Marker {...props} />
      {node.distance === 0 ? <FailingLabel {...props} /> : <Label {...props} />}
    </>
  );
  const position = { left: node.x, top: node.y };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {topSuspect ? (
          <button
            type="button"
            onClick={() => onSelect(topSuspect)}
            aria-pressed={isSelected}
            style={position}
            className="absolute -translate-1/2 rounded-full outline-offset-4 outline-marigold focus-visible:outline-3"
          >
            {content}
          </button>
        ) : (
          <div style={position} className="absolute -translate-1/2">
            {content}
          </div>
        )}
      </TooltipTrigger>
      <TooltipContent side={node.side === 'canopy' ? 'top' : 'bottom'} sideOffset={8}>
        <Details {...props} />
      </TooltipContent>
    </Tooltip>
  );
}

function Marker({ node, status, suspects, incident, isBefore, isSelected }: Props) {
  if (node.distance === 0) {
    const isResolved = incident.status === 'resolved';
    return (
      <span className="relative grid size-10 place-items-center">
        {/* Calls for attention only until someone takes the incident. */}
        {incident.status === 'open' && !isBefore && (
          <span className="absolute inset-0 animate-fault-pulse rounded-full bg-destructive" />
        )}
        <span
          className={cn(
            'orb relative grid size-full place-items-center rounded-full text-white transition-colors duration-300',
            isResolved || isBefore ? 'bg-leaf' : 'bg-destructive',
          )}
        >
          {isResolved && !isBefore && <CheckIcon aria-hidden className="size-5" strokeWidth={3} />}
        </span>
      </span>
    );
  }
  if (node.side === 'canopy') return <span className="orb block size-5 rounded-full bg-leaf" />;
  if (suspects.length > 0) {
    return (
      <span
        className={cn(
          'orb grid size-9 place-items-center rounded-full bg-marigold leading-none font-bold text-marigold-foreground transition-transform duration-300',
          isSelected && 'scale-115',
          isBefore && 'animate-in zoom-in-50',
        )}
      >
        <span className="translate-y-px">{suspects.length}</span>
      </span>
    );
  }
  if (status === 'unknown') {
    return (
      <span className="grid size-7 place-items-center rounded-full border-2 border-dashed border-root bg-soil-2 text-sm leading-none font-semibold text-root">
        <span className="translate-y-px">?</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        'block size-4.5 rounded-full',
        status === 'out_of_scope' ? 'border-2 border-soil-line bg-soil-3' : 'orb bg-root',
      )}
    />
  );
}

function FailingLabel({ service, incident, suspects, isBefore }: Props) {
  const state = incident.status === 'resolved' ? 'Recovered' : 'Failing';
  return (
    <span className="absolute bottom-1/2 left-full mb-2 ml-3 text-left leading-tight whitespace-nowrap">
      <span className="type-wide block text-xl font-bold">{service.name}</span>
      <span className="block text-sm text-muted-foreground">
        {isBefore ? 'Working' : state}
        {suspects.length > 0 && `, ${plural(suspects.length, 'recent change')}`}
      </span>
    </span>
  );
}

function Label({ node, service, status, suspects, isBefore }: Props) {
  const isRoot = node.side === 'root';
  const state = () => {
    if (status === null) return isBefore ? 'Working' : 'Affected';
    if (suspects.length > 0) return plural(suspects.length, 'change');
    return status === 'changed' ? 'No changes yet' : coverageLabel[status];
  };
  return (
    <span
      className={cn(
        'absolute leading-tight',
        isRoot && 'text-soil-foreground',
        // Beyond a leaf the space is free. Otherwise the label goes beside the node, clear of lines.
        node.isLeaf && 'left-1/2 w-30 -translate-x-1/2 text-center',
        node.isLeaf && (isRoot ? 'top-full mt-1.5' : 'bottom-full mb-1.5'),
        !node.isLeaf && 'top-1/2 left-full ml-2.5 w-max max-w-26 -translate-y-1/2 text-left',
      )}
    >
      <span className="type-narrow block truncate text-[0.95rem] font-semibold">
        {service.name}
      </span>
      <span className={cn('block text-sm', isRoot ? 'text-soil-muted' : 'text-muted-foreground')}>
        {state()}
      </span>
    </span>
  );
}

const EXPLANATIONS: Record<Exclude<CoverageStatus, 'changed'>, string> = {
  quiet: 'It reports its changes, and made none in the 24 hours before.',
  unknown: 'It has never reported a change, so it cannot be ruled out.',
  out_of_scope: 'It is more than three steps away, so it was not checked.',
};

/** How many changes the small box beside a service has room for. */
const LISTED = 5;

function Details({ service, status, suspects, incident, isBefore }: Props) {
  return (
    <>
      <p className="font-semibold">
        {service.name}, owned by {service.owner}
      </p>
      {status === null && !isBefore && (
        <p>It relies on {incident.service.name}, so it is affected too.</p>
      )}
      {status !== null && status !== 'changed' && <p>{EXPLANATIONS[status]}</p>}
      {suspects.slice(0, LISTED).map(({ change, minutesBefore }) => (
        <p key={change.id}>
          {change.summary}, {formatBefore(minutesBefore)}
        </p>
      ))}
      {suspects.length > LISTED && <p>And {suspects.length - LISTED} more.</p>}
    </>
  );
}
