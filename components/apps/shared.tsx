import type { ReactNode } from "react";

export function AppShell({
  title,
  meta,
  children,
}: {
  title: string;
  meta: string;
  children: ReactNode;
}) {
  return (
    <article className="glass flex min-h-0 flex-1 flex-col rounded-3xl p-5">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="text-xs text-white/70">{meta}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </article>
  );
}

export function StatusLine({ children }: { children: ReactNode }) {
  return <p className="text-sm text-white/70">{children}</p>;
}

export function RowList({ children }: { children: ReactNode }) {
  return <ul className="space-y-2">{children}</ul>;
}

export function RowLink({
  href,
  title,
  meta,
}: {
  href: string;
  title: string;
  meta: string;
}) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="glass-subtle block rounded-2xl p-3 transition hover:bg-white/10"
      >
        <p className="text-sm font-medium leading-snug">{title}</p>
        <p className="mt-1 text-xs text-white/70">{meta}</p>
      </a>
    </li>
  );
}

export function MockRow({ title, meta }: { title: string; meta: string }) {
  return (
    <li className="glass-subtle rounded-2xl p-3">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-xs text-white/70">{meta}</p>
    </li>
  );
}
