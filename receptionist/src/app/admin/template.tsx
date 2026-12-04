/**
 * A template (unlike a layout) re-mounts on every navigation, so each page's
 * sections slide in one after another. Timings live in globals.css.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="stagger [--stagger:80ms]">{children}</div>;
}
