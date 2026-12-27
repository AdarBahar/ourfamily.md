import { useEffect, useRef, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import type { Graph, Entry, Person } from "../src/graph";
export type Selection = {
  kind: "person" | "event" | "place" | "media" | "source";
  id: string;
};
export type Pick = (kind: Selection["kind"], id: string) => void;
export type Props = {
  g: Graph;
  pick: Pick;
  fid: string;
  attached: string[];
  mode:"serve"|"host"|"demo";
  focus: string;
  onFocus: (id: string) => void;
};
export const rtl = (s = "") =>
  /^[^A-Za-z\u0590-\u08ff]*[\u0590-\u08ff]/.test(s);
import { dateYears } from "../src/dates.ts";
export const eventYear = (e: Entry) => (e.when ? dateYears(e.when)[0] : e.year);
export const when = (e: Entry) =>
  e.when?.original ||
  e.date ||
  [e.year, e.endYear].filter((x) => x != null).join(" – ") ||
  "Date unknown";
export function dates(p: Person) {
  return !p.born && !p.died
    ? "Dates unknown"
    : [p.born || "?", p.died || (p.life === "living" ? "present" : "?")].join(
        " – ",
      );
}
export function years(p: Person) {
  const short = (s?: string) => {
    if (!s) return;
    const yr = s.match(/\d{4}/)?.[0];
    if (!yr) return s;
    return (
      (/^before |לפני |^עד /i.test(s)
        ? "< "
        : /בערך|בקירוב|משוער|about|circa|^c[.]|[0-9]–[0-9]/i.test(s)
          ? "c. "
          : "") + yr
    );
  };
  return dates({ ...p, born: short(p.born), died: short(p.died) });
}
export const ordered = (a: Entry, b: Entry) =>
  (eventYear(a) ?? 1e5) - (eventYear(b) ?? 1e5);
export const file = (fid: string, id: string) =>
  "/api/file/" + encodeURIComponent(id);
export const about = (e: Entry, id: string) =>
  e.people.includes(id) || e.accounts?.some((x) => x.person === id);
export const relative = (r: Graph["relationships"][number], id: string) =>
  r.from === id ? r.to : r.from;
export const label = (r: Graph["relationships"][number], id: string) =>
  r.kind === "parent"
    ? r.from === id
      ? "Child"
      : "Parent"
    : r.kind === "guardian"
      ? r.from === id
        ? "Ward"
        : "Guardian"
      : r.kind === "uncle_aunt"
        ? r.from === id
          ? "Niece or nephew"
          : "Aunt or uncle"
        : r.kind;
export const tentative = (r: { status?: string }) =>
  r.status === "possible" || r.status === "disputed";
export function Brand() {
  return (
    <a href="/" className="brand" aria-label="Homepage">
      <img alt="" src="/swallow.svg" />
      OurFamily.md
    </a>
  );
}
export function CopyText({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [copied, set] = useState(false),
    [manual, manualSet] = useState(false);
  return (
    <>
      <button
        type="button"
        className="soft"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set(true);
            setTimeout(() => set(false), 2000);
          } catch {
            manualSet(true);
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Copied" : label}
      </button>
      {manual && (
        <textarea
          name="copy"
          aria-label="Copy text"
          readOnly
          onFocus={(e) => e.target.select()}
          value={text}
        />
      )}
    </>
  );
}
export function Sheet({
  close,
  title,
  children,
  wide = false,
}: {
  close: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="surface">
        <div className="sheetbar">
          <b>{title}</b>
          <button type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
