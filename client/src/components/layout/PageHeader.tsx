import type { ReactNode } from 'react';

interface Props {
  title: string;
  description: string;
  children?: ReactNode;
}

export function PageHeader({ title, description, children }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <title>{`${title} | FaultRoot`}</title>
      <div className="max-w-2xl">
        <h1 className="type-wide text-4xl leading-tight font-extrabold sm:text-5xl">{title}</h1>
        <p className="mt-2 text-lg text-balance text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}
