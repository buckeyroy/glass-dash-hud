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
    <article className="flex min-h-0 flex-1 flex-col">
      <header className="mb-5 flex items-end justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <span className="text-sm text-white/70">{meta}</span>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </article>
  );
}

export function WidgetShell({
  title,
  meta,
  onOpen,
  children,
}: {
  title: string;
  meta: string;
  onOpen?: () => void;
  children: ReactNode;
}) {
  return (
    <article className="glass flex min-h-[320px] flex-col rounded-[28px] p-6">
      <header className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-sm text-white/70">{meta}</p>
        </div>
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            className="rounded-full bg-white/8 px-3 py-1.5 text-sm text-white/80 hover:bg-white/12"
          >
            Open
          </button>
        ) : null}
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </article>
  );
}

export function StatusLine({ children }: { children: ReactNode }) {
  return <p className="text-sm text-white/70">{children}</p>;
}

export function RowList({ children }: { children: ReactNode }) {
  return <ul className="space-y-2.5">{children}</ul>;
}

export function RowLink({
  href,
  title,
  meta,
  rank,
  logo,
}: {
  href: string;
  title: string;
  meta: string;
  rank?: number;
  logo?: string;
}) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="glass-subtle flex items-start gap-3 rounded-2xl px-4 py-3.5 transition hover:bg-white/10"
      >
        {rank !== undefined ? (
          <span className="mt-0.5 w-6 shrink-0 text-base font-semibold text-emerald-300">
            {rank}
          </span>
        ) : null}
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo}
            alt=""
            className="mt-0.5 h-5 w-5 shrink-0 rounded-[4px] object-contain"
            loading="lazy"
            onError={(event) => {
              const target = event.currentTarget as HTMLImageElement;
              target.style.display = "none";
            }}
          />
        ) : null}
        <span className="min-w-0">
          <span className="block text-base font-medium leading-snug">{title}</span>
          <span className="mt-1 block text-sm text-white/70">{meta}</span>
        </span>
      </a>
    </li>
  );
}

export function MockRow({ title, meta }: { title: string; meta: string }) {
  return (
    <li className="glass-subtle rounded-2xl px-4 py-3.5">
      <p className="text-base font-medium">{title}</p>
      <p className="mt-1 text-sm text-white/70">{meta}</p>
    </li>
  );
}

export function InboxRow({
  from,
  subject,
  preview,
  time,
  unread,
}: {
  from: string;
  subject: string;
  preview: string;
  time: string;
  unread: boolean;
}) {
  return (
    <li
      className={`glass-subtle rounded-2xl px-4 py-3.5 ${
        unread ? "bg-white/8" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm text-white/70">
            {unread ? (
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
            ) : null}
            <span className={unread ? "font-medium text-white" : ""}>{from}</span>
          </p>
          <p className="mt-1 text-base font-semibold leading-snug">{subject}</p>
          <p className="mt-1 line-clamp-1 text-sm text-white/70">{preview}</p>
        </div>
        <time className="shrink-0 text-xs text-white/55">{time}</time>
      </div>
    </li>
  );
}
