import Link from "next/link";
import { Suspense } from "react";

const ICONS = {
  check: "m3 8.5 3.2 3.2L13 5",
  right: "m6 3.5 4.5 4.5L6 12.5",
  left: "M10 3.5 5.5 8l4.5 4.5",
  plus: "M8 3v10M3 8h10",
  close: "m4 4 8 8M12 4l-8 8",
  grip: "M3 5.5h10M3 10.5h10",
  search: "M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM10.5 10.5 14 14",
};

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="ico" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "?") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
}

/** A person's initials and name. */
export function Who({ name }: { name: string | null | undefined }) {
  if (!name) return <span className="muted">No owner</span>;
  return (
    <span className="who">
      <span className="av" aria-hidden="true">{initials(name)}</span>
      {name}
    </span>
  );
}

export type Crumb = { label: string; href?: string };

/** The location trail under the menu, then the page itself. */
export function Page({ crumbs, hop, children }: {
  crumbs: Crumb[];
  hop?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="where">
        <div className="wrap">
          <nav aria-label="You are here">
            <ol className="crumbs">
              {crumbs.map((crumb, i) => (
                <li key={i}>
                  {i > 0 && <Icon name="right" />}
                  {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link>
                    : <span aria-current="page">{crumb.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
          {hop && <div className="hop">{hop}</div>}
        </div>
      </div>
      <main><div className="wrap">{children}</div></main>
    </>
  );
}

export function Bones() {
  return (
    <div aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="bones">
          <span className="bone" style={{ width: "72%" }} />
          <span className="bone" style={{ width: "44%" }} />
        </div>
      ))}
    </div>
  );
}

function Loading() {
  return (
    <main aria-busy="true">
      <div className="wrap loading">
        <span className="visually-hidden">Loading</span>
        <Bones />
      </div>
    </main>
  );
}

/** Wraps a page so its placeholder shows at once while its data loads. */
export function streamed<P extends object>(Content: (props: P) => Promise<React.ReactNode>) {
  return function StreamedPage(props: P) {
    return <Suspense fallback={<Loading />}><Content {...props} /></Suspense>;
  };
}
