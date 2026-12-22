import { CopyIcon, DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { usePostmortem } from '@/api/queries';
import type { Incident } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

/** The Markdown draft, ready to paste into wherever the team keeps its post-mortems. */
export function Postmortem({ incident }: { incident: Incident }) {
  const { data: markdown, error } = usePostmortem(incident.id, true);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown ?? '');
      toast.success('Post-mortem copied');
    } catch {
      toast.error('The browser blocked copying. Download the file instead.');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([markdown ?? ''], { type: 'text/markdown' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${incident.reference}.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby="postmortem-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="postmortem-heading" className="type-wide text-2xl font-bold">
          Post-mortem draft
        </h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={copy} disabled={!markdown}>
            <CopyIcon /> Copy
          </Button>
          <Button variant="outline" size="sm" onClick={download} disabled={!markdown}>
            <DownloadIcon /> Download
          </Button>
        </div>
      </div>
      {error && <p className="mt-4 text-destructive">{error.message}</p>}
      {!error && !markdown && <Skeleton className="mt-5 h-72" />}
      {markdown && (
        <div className="mt-5 space-y-1.5 rounded-2xl border bg-card p-6">
          {markdown.split('\n').map((line, i) => (
            <PreviewLine key={i} line={line} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Covers the three kinds of line the draft uses, so the app needs no Markdown library. */
function PreviewLine({ line }: { line: string }) {
  if (line.startsWith('# ')) return <h3 className="text-xl font-bold">{line.slice(2)}</h3>;
  if (line.startsWith('## ')) return <h4 className="pt-4 font-bold">{line.slice(3)}</h4>;
  if (line.startsWith('- ')) {
    const [label, ...rest] = line.slice(2).split(': ');
    return (
      <p className="gap-x-4 sm:grid sm:grid-cols-[11rem_1fr]">
        <span className="text-muted-foreground">{label}</span> {rest.join(': ')}
      </p>
    );
  }
  return line && <p>{line}</p>;
}
