export interface PostmortemInput {
  reference: string;
  title: string;
  serviceName: string;
  severity: string;
  alertCount: number;
  startedAt: Date;
  acknowledgedAt: Date | null;
  resolvedAt: Date;
  resolution: string;
  rootCause: {
    summary: string;
    serviceName: string;
    type: string;
    author: string;
    minutesBefore: number;
    path: string[];
  } | null;
  /** Services that rely on the failing one. */
  affected: string[];
  /** Services whose change history was unknown when the incident was resolved. */
  unknown: string[];
  timeline: { at: Date; actor: string; message: string }[];
}

/** Writes a post-mortem draft in Markdown from what was recorded during the incident. */
export function renderPostmortem(input: PostmortemInput): string {
  const { startedAt, acknowledgedAt, resolvedAt, rootCause } = input;

  const facts: [string, string][] = [
    ['Service', input.serviceName],
    ['Severity', input.severity],
    ['Started', formatTime(startedAt)],
    [
      'Time to acknowledge',
      acknowledgedAt
        ? formatMinutes(minutesBetween(startedAt, acknowledgedAt))
        : 'Not acknowledged',
    ],
    ['Time to resolve', formatMinutes(minutesBetween(startedAt, resolvedAt))],
    ['Alerts received', String(input.alertCount)],
    ['Also affected', input.affected.join(', ') || 'No other services'],
  ];

  return [
    `# ${input.reference}: ${input.title}`,
    '',
    ...facts.map(([label, value]) => `- ${label}: ${value}`),
    '',
    '## Root cause',
    '',
    rootCause
      ? `${rootCause.summary} (${rootCause.type.replace('_', ' ')} on ${rootCause.serviceName} by ` +
        `${rootCause.author}), ${formatMinutes(rootCause.minutesBefore)} before the incident. ` +
        describeSpread(rootCause.path)
      : 'No recorded change was confirmed as the root cause.',
    '',
    '## Resolution',
    '',
    input.resolution,
    '',
    ...(input.unknown.length > 0
      ? [
          '## Gaps in the evidence',
          '',
          `These services had no change history, so they could not be ruled out: ${input.unknown.join(', ')}.`,
          '',
        ]
      : []),
    '## Timeline',
    '',
    ...input.timeline.map(({ at, actor, message }) => `- ${formatTime(at)}: ${message} (${actor})`),
    '',
  ].join('\n');
}

/** The path runs from the failing service to the change. Damage travels the other way. */
function describeSpread(path: string[]): string {
  const [changed, firstBroken, ...rest] = path.toReversed();
  if (!firstBroken) return 'The change was on the failing service itself.';
  return [`${changed} broke ${firstBroken}`, ...rest.map((name) => `which broke ${name}`)]
    .join(', ')
    .concat('.');
}

const minutesBetween = (from: Date, to: Date) =>
  Math.round((to.getTime() - from.getTime()) / 60_000);

const formatTime = (date: Date) => `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}
