import Link from "next/link";
import { Logo } from "./logo";

const at = (value: string) => ({ "--at": value }) as React.CSSProperties;
const span = (a: string, b: string) => ({ "--a": a, "--b": b }) as React.CSSProperties;

/** Sign-in and sign-up: the form on the left, one task's line on the right. */
export function Gate({ children }: { children: React.ReactNode }) {
  return (
    <div className="app">
      <div className="gate">
        <main>
          <Link className="brand" href="/"><Logo /> Task Manager</Link>
          <div className="form">{children}</div>
        </main>
        <aside className="aside" aria-label="What Task Manager does">
          <h2>What you said on the 3rd is still here on the 24th</h2>
          <div className="one" role="img"
            aria-label="A task raised on 3 December, due on 10 December and still open on 24 December">
            <i style={span("0%", "33.3%")} />
            <i className="l" style={span("33.3%", "100%")} />
            <b style={at("0%")} />
            <b style={at("33.3%")} />
            <b className="l" style={at("66.6%")} />
            <b className="l f" style={at("100%")} />
            <span style={at("0%")}>3 Dec</span>
            <span style={at("33.3%")}>Due 10 Dec</span>
            <span style={at("66.6%")}>17 Dec</span>
            <span style={at("100%")}>24 Dec</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
