import { PdfReader } from "./pdf";
import { Scan } from "./loading";
import { forEvent, formatOf, isImage, sourceLinks } from "./catalog";
import { decades } from "../src/dates.ts";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  TreePine,
  ExternalLink,
  Minus,
  Plus,
  Download,
  X,
  Search,
  MapPin,
  BookOpen,
} from "lucide-react";
import {
  about,
  dates,
  file,
  label,
  ordered,
  relative,
  Props,
  Selection,
  tentative,
  when,
  CopyText,
} from "./common";
import type { Entry, Graph, Media } from "../src/graph";
export function Find({ g, pick }: Props) {
  const [q, set] = useState("");
  const all = [
    ...g.people.map((p) => ({
      title: p.name,
      extra: [...(p.aliases || []), ...(p.names || []).map((n) => n.value)],
      kind: "person" as const,
      id: p.id,
    })),
    ...g.places.map((p) => ({
      title: p.name,
      extra: [...(p.aliases || []), p.country],
      kind: "place" as const,
      id: p.id,
    })),
    ...g.sources.map((s) => ({
      title: s.title,
      extra: [s.repository, s.reference, s.citation, s.collection],
      kind: "source" as const,
      id: s.id,
    })),
    ...g.media.map((m) => ({
      title: m.caption,
      extra: [m.translation, m.filename],
      kind: "media" as const,
      id: m.id,
    })),
    ...g.events.map((e) => ({
      title: e.text,
      extra: [when(e)],
      kind: "event" as const,
      id: e.id,
    })),
  ];
  const rows = all.filter((i) =>
    [i.title, ...(i.extra || [])]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="content find">
      <label className="search">
        <Search />
        <input
          autoFocus
          name="search"
          aria-label="Find in atlas"
          placeholder="Search people, places and records"
          dir="auto"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {!rows.length && <p>No matches. Try a different spelling.</p>}
      {rows.slice(0, 200).map((i) => (
        <button
          type="button"
          className="row"
          key={i.kind + i.id}
          onClick={() => pick(i.kind, i.id)}
        >
          <div>
            <strong dir="auto">{i.title}</strong>
            <small>{i.kind}</small>
          </div>
          <ArrowRight />
        </button>
      ))}
    </div>
  );
}
const words: Record<string, string> = {
  kin: "Family",
  work: "Work",
  marriage: "Marriage",
  birth: "Birth",
  death: "Death",
  residence: "Home",
  travel: "Travel",
  deportation: "Deportation",
  migration: "Migration",
  burial: "Burial",
  record: "Record",
  immigration: "Immigration",
  service: "Service",
  move: "Move",
  transport: "Transport",
  notice: "Notice",
};
function EventList({
  events,
  ctx,
  compact = false,
  person,
}: {
  events: Entry[];
  ctx: Props;
  compact?: boolean;
  person?: string;
}) {
  const { g, pick, attached, fid } = ctx;
  return (
    <div className={"events" + (compact ? " compact" : "")}>
      {[...events].sort(ordered).map((e) => {
        const account = e.accounts?.find((a) => a.person === person);
        const location = e.locations?.find((l) =>
          ["site", "destination", "burial"].includes(l.role),
        );
        const place = g.places.find((p) => p.id === location?.place);
        const scan =
          !compact &&
          g.media.find(
            (m) => attached.includes(m.id) && isImage(m) && forEvent(m, e),
          );
        const names = e.people
          .map((id) => g.people.find((p) => p.id === id)?.name)
          .filter(Boolean);
        return (
          <button
            type="button"
            className="event"
            key={e.id}
            onClick={() => pick("event", e.id)}
          >
            <div className="date" dir="auto">
              {when(e)}
            </div>
            <div className="eventText">
              <small>
                {[
                  tentative(e) ? "Uncertain" : "",
                  words[e.kind] || e.kind,
                  place?.name,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
              {!compact && names.length > 0 && (
                <h3 dir="auto">{names.join(" · ")}</h3>
              )}
              <p dir="auto">{account?.text || e.text}</p>
            </div>
            {scan && <Scan src={file(fid, scan.id) + "?preview=1"} />}
            <ChevronRight />
          </button>
        );
      })}
    </div>
  );
}
export function Timeline(ctx: Props) {
  const { g, focus } = ctx;
  const [filter, set] = useState(""),
    [era, choose] = useState("all");
  const events = g.events
    .filter((e) => !filter || about(e, filter))
    .sort(ordered);
  const general = g.notes.filter((n) => !n.people.length);
  const group = (e: Entry) => decades(e.when, e.year, e.endYear);
  const eras = Array.from(new Set(events.flatMap(group))).sort(
    (a, b) => (parseInt(a) || 1e6) - (parseInt(b) || 1e6),
  );
  return (
    <section className="chronicle">
      <div className="pageTitle">
        <h1>Family timeline</h1>
        <select
          name="relative"
          aria-label="Filter by person"
          value={filter}
          onChange={(e) => {
            set(e.target.value);
            choose("all");
          }}
        >
          <option value="">Everyone</option>
          {[...g.people]
            .sort((a, b) =>
              a.id === focus
                ? -1
                : b.id === focus
                  ? 1
                  : a.name.localeCompare(b.name),
            )
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </div>
      <div className="eras">
        {["all", ...eras].map((k) => (
          <button
            type="button"
            key={k}
            aria-pressed={k === era}
            onClick={(e) => {
              choose(k);
              e.currentTarget.scrollIntoView({
                inline: "nearest",
                block: "nearest",
              });
              e.currentTarget.closest(".chronicle")!.scrollTo({ top: 0 });
            }}
          >
            {k === "all" ? "All years" : k}
          </button>
        ))}
      </div>
      {!events.length ? (
        <p>No events recorded here yet.</p>
      ) : (
        <EventList
          ctx={ctx}
          person={filter}
          events={events.filter((e) => era === "all" || group(e).includes(era))}
        />
      )}{" "}
      {general.length > 0 && !filter && era === "all" && (
        <>
          <h2>Family notes</h2>
          {general.map((n) => (
            <article key={n.id}>
              <p dir="auto">{n.text}</p>
              <small>
                {[n.by, n.date, n.status].filter(Boolean).join(" · ")}
              </small>
              <Evidence ctx={ctx} refs={n.sources} />
            </article>
          ))}
        </>
      )}
    </section>
  );
}
function Gallery({ rows, ctx }: { rows: Media[]; ctx: Props }) {
  return rows.length ? (
    <>
      <h3>Originals · {rows.length}</h3>
      <div className="gallery">
        {rows.map((m) => (
          <button
            type="button"
            key={m.id}
            onClick={() => ctx.pick("media", m.id)}
          >
            {ctx.attached.includes(m.id) && isImage(m) ? (
              <Scan src={file(ctx.fid, m.id) + "?preview=1"} />
            ) : (
              <BookOpen />
            )}
            <small dir="auto">{m.caption}</small>
          </button>
        ))}
      </div>
    </>
  ) : null;
}
function Evidence({ refs, ctx }: { refs: string[] | undefined; ctx: Props }) {
  const list = ctx.g.sources.filter((s) => refs?.includes(s.id));
  return list.length ? (
    <details>
      <summary>Sources · {list.length}</summary>
      {list.map((s) => (
        <button
          type="button"
          key={s.id}
          className="row"
          onClick={() => ctx.pick("source", s.id)}
        >
          <bdi>{s.title}</bdi>
          <ChevronRight />
        </button>
      ))}
    </details>
  ) : null;
}
export function Detail({
  selected,
  browse,
  ctx,
  back,
  close,
  add,
}: {
  selected: Selection;
  browse?: { index: number; count: number; jump: (i: number) => void };
  ctx: Props;
  back?: () => void;
  close: () => void;
  add?: () => void;
}) {
  const { g, pick } = ctx,
    { kind, id } = selected;
  const ref = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
    ref.current?.querySelector(".imageBox")?.scrollTo(0, 0);
    setZoom(1);
  }, [id, kind]);
  const persons = (ids: string[]) =>
    g.people
      .filter((p) => ids.includes(p.id))
      .map((p) => (
        <button
          type="button"
          key={p.id}
          className="soft"
          onClick={() => pick("person", p.id)}
        >
          <bdi>{p.name}</bdi>
          <ArrowRight />
        </button>
      ));
  const relatedEvents = (ids: Set<string>) => {
    const events = g.events.filter((e) => ids.has(e.id));
    return events.length ? (
      <>
        <h3>Linked events</h3>
        <EventList ctx={ctx} events={events} compact />
      </>
    ) : null;
  };
  function detail() {
    if (kind === "person") {
      const p = g.people.find((p) => p.id === id);
      if (!p) return;
      const relationships = g.relationships.filter(
        (r) => r.from === id || r.to === id,
      );
      const events = g.events.filter((e) => about(e, id)),
        notes = g.notes.filter((n) => n.people.includes(id)),
        media = g.media.filter((m) => m.people.includes(id));
      return (
        <>
          <h1 dir="auto">{p.name}</h1>
          <p className="life">
            {dates(p)}
            {tentative(p) ? " · Identity uncertain" : ""}
          </p>
          {p.summary && <p dir="auto">{p.summary}</p>}
          <div className="actions">
            <button
              type="button"
              className="solid"
              onClick={() => ctx.onFocus(id)}
            >
              <TreePine />
              Center tree here
            </button>
            <CopyText text={location.href} label="Copy link" />
          </div>
          {p.aliases?.length ? (
            <details>
              <summary>Other names</summary>
              <p dir="auto">{p.aliases.join(" · ")}</p>
            </details>
          ) : null}
          {relationships.length > 0 && (
            <details>
              <summary>Family · {relationships.length}</summary>
              {relationships.map((r) => {
                const x = g.people.find((p) => p.id === relative(r, id))!;
                return (
                  <button
                    type="button"
                    key={r.id}
                    className="row"
                    onClick={() => pick("person", x.id)}
                  >
                    <div>
                      <strong dir="auto">{x.name}</strong>
                      <small>
                        {label(r, id)}
                        {tentative(r) ? " · uncertain" : ""}
                        {r.note ? " · " + r.note : ""}
                      </small>
                    </div>
                    <ChevronRight />
                  </button>
                );
              })}
            </details>
          )}
          {events.length > 0 && (
            <>
              <h3>Life events</h3>
              <EventList ctx={ctx} compact person={id} events={events} />
            </>
          )}
          {p.question && (
            <>
              <h3>Still unknown</h3>
              <p dir="auto">{p.question}</p>
            </>
          )}
          {notes.length > 0 && (
            <details open>
              <summary>Family notes · {notes.length}</summary>
              {notes.map((n) => (
                <div key={n.id}>
                  <p dir="auto">{n.text}</p>
                  <small>
                    {[n.by, n.date, n.status].filter(Boolean).join(" · ")}
                  </small>
                  <Evidence refs={n.sources} ctx={ctx} />
                </div>
              ))}
            </details>
          )}
          <Gallery rows={media} ctx={ctx} />
          <Evidence refs={p.sources} ctx={ctx} />
        </>
      );
    }
    if (kind === "place") {
      const p = g.places.find((p) => p.id === id);
      if (!p) return;
      const events = g.events.filter((e) =>
          e.locations?.some((l) => l.place === id),
        ),
        ids = [...new Set(events.flatMap((e) => e.people))];
      return (
        <>
          <h1 dir="auto">{p.name}</h1>
          <p className="life">
            {[p.country, p.precision].filter(Boolean).join(" · ")}
          </p>
          {!!p.aliases?.length && <p dir="auto">{p.aliases.join(" · ")}</p>}
          <div className="actions">{persons(ids)}</div>
          {[
            "site",
            "origin",
            "destination",
            "burial",
            "record",
            "possible",
            "context",
          ].map((r, i) => {
            const rows = events.filter((e) =>
              e.locations?.some((l) => l.place === id && l.role === r),
            );
            return rows.length ? (
              <div key={r}>
                <h3>
                  {
                    [
                      "What happened here",
                      "From here",
                      "Arrivals",
                      "Burials",
                      "Records filed here",
                      "Possible connections",
                      "Background",
                    ][i]
                  }
                </h3>
                <EventList events={rows} ctx={ctx} compact />
              </div>
            ) : null;
          })}
          {!events.length && <p>No events linked to this place yet.</p>}
        </>
      );
    }
    if (kind === "event") {
      const e = g.events.find((e) => e.id === id);
      if (!e) return;
      const rows = g.media.filter((m) => forEvent(m, e));
      return (
        <>
          <h1>{words[e.kind] || e.kind}</h1>
          <p className="life">
            {when(e)} · {e.status || "Unrated"}
          </p>
          <p dir="auto">{e.text}</p>
          <div className="actions">{persons(e.people)}</div>
          {e.locations?.map((l, i) => (
            <button
              type="button"
              key={i}
              className="row"
              onClick={() => pick("place", l.place)}
            >
              <MapPin />
              <bdi>{g.places.find((p) => p.id === l.place)?.name}</bdi>
              <small>{l.role}</small>
              <ChevronRight />
            </button>
          ))}
          {e.accounts
            ?.filter((a) => a.text !== e.text)
            .map((a, i) => (
              <div key={i}>
                <h3 dir="auto">
                  {g.people.find((p) => p.id === a.person)?.name}
                </h3>
                <small>{a.status}</small>
                <p dir="auto">{a.text}</p>
                <Evidence refs={a.sources} ctx={ctx} />
              </div>
            ))}
          <Gallery ctx={ctx} rows={rows} />
          <Evidence refs={e.sources} ctx={ctx} />
        </>
      );
    }
    if (kind === "source") {
      const s = g.sources.find((s) => s.id === id);
      if (!s) return;
      const links = sourceLinks(g).get(id)!;
      return (
        <>
          <h2 dir="auto">{s.title}</h2>
          <dl className="citationData">
            {Object.entries({
              Type: s.kind,
              Repository: s.repository,
              Collection: s.collection,
              Reference: s.reference,
              Accessed: s.accessed,
            }).map(([field, value]) =>
              value ? (
                <div key={field}>
                  <dt>{field}</dt>
                  <dd dir="auto">{value}</dd>
                </div>
              ) : null,
            )}
          </dl>
          {s.citation !== s.url && <p dir="auto">{s.citation}</p>}
          {s.url && (
            <a href={s.url} target="_blank" rel="noreferrer" className="soft">
              View source <ExternalLink />
            </a>
          )}
          <Gallery
            rows={g.media.filter((m) => m.sources?.includes(id))}
            ctx={ctx}
          />
          <div className="actions">{persons([...links.people])}</div>
          {relatedEvents(links.events)}
          <CopyText text={location.href} label="Copy link" />
        </>
      );
    }
    const m = g.media.find((m) => m.id === id);
    if (!m) return;
    const url = file(ctx.fid, id);
    return (
      <>
        <h2 dir="auto">{m.caption}</h2>
        <small dir="auto">
          {[formatOf(m), m.filename, m.status].filter(Boolean).join(" · ")}
        </small>
        {ctx.attached.includes(id) ? (
          <>
            {formatOf(m) === "Audio" ? (
              <audio controls src={url} />
            ) : formatOf(m) === "Video" ? (
              <video controls src={url} />
            ) : formatOf(m) === "PDF" ? (
              <PdfReader key={id} src={url} />
            ) : isImage(m) ? (
              <>
                <div className="imageBox">
                  <Scan
                    full
                    key={id}
                    src={url}
                    alt={m.caption}
                    style={{ width: zoom * 100 + "%" }}
                  />
                </div>
                <div className="actions">
                  <button
                    type="button"
                    className="soft"
                    aria-label="Zoom out"
                    disabled={zoom === 1}
                    onClick={() => setZoom(Math.max(1, zoom - 0.5))}
                  >
                    <Minus />
                  </button>
                  <button
                    type="button"
                    className="soft"
                    aria-label="Zoom in"
                    disabled={zoom === 6}
                    onClick={() => setZoom(Math.min(6, zoom + 0.5))}
                  >
                    <Plus />
                  </button>
                </div>
              </>
            ) : null}
            <div className="actions">
              <a className="soft" download={m.filename || m.id} href={url}>
                <Download />
                Download
              </a>
              <CopyText label="Copy link" text={location.href} />
            </div>
          </>
        ) : (
          <p>
            The original file is missing or its format isn’t supported here.
          </p>
        )}
        {m.translation && (
          <>
            <h3>Translation</h3>
            <p dir="auto">{m.translation}</p>
          </>
        )}
        <div className="actions">{persons(m.people)}</div>
        <Evidence refs={m.sources} ctx={ctx} />
        {relatedEvents(new Set(m.events))}
      </>
    );
  }
  return (
    <dialog
      aria-label={kind + " details"}
      ref={ref}
      className={"detail detail-" + kind}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="surface">
        <div className="sheetbar">
          {browse ? (
            <div className="actions browseRecords">
              <button
                aria-label="Previous source"
                disabled={browse.index === 0}
                onClick={() => browse.jump(browse.index - 1)}
              >
                <ChevronLeft />
              </button>
              <span aria-live="polite">
                {browse.index + 1} of {browse.count}
              </span>
              <button
                aria-label="Next source"
                disabled={browse.index + 1 === browse.count}
                onClick={() => browse.jump(browse.index + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          ) : back ? (
            <button type="button" onClick={back}>
              <ChevronLeft />
              Back
            </button>
          ) : (
            <b>{kind === "person" ? "Life story" : kind}</b>
          )}
          {add && (
            <button type="button" onClick={add}>
              <Plus />
              Add a memory
            </button>
          )}
          <button type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="content story">
          {detail() || <p>This record isn’t in the current version.</p>}
        </div>
      </div>
    </dialog>
  );
}
