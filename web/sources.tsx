import { useEffect, useMemo, useState, useRef } from "react";
import {
  Search,
  LayoutGrid,
  List,
  BookOpen,
  FileText,
  AudioLines,
  Film,
  Files,
  ImageOff,
  ArrowUpDown,
  ChevronRight,
  X,
} from "lucide-react";
import { file, type Props, type Selection, tentative } from "./common";
import {
  catalog,
  sortedRows,
  normalize,
  isImage,
  type CatalogRow,
} from "./catalog";
import { Scan } from "./loading";

function Exhibit({ row, ctx }: { row: CatalogRow; ctx: Props }) {
  const { media: m, source: s, type, title, id, year, available } = row;
  const Icon = s
    ? BookOpen
    : !available
      ? ImageOff
      : type === "Audio"
        ? AudioLines
        : type === "Video"
          ? Film
          : FileText;
  const image = m && available && isImage(m);
  return (
    <button
      type="button"
      className="exhibit"
      onClick={() => ctx.pick(m ? "media" : "source", id)}
    >
      <span className={"mount" + (s ? " manuscript" : "")}>
        {image ? (
          <Scan src={file(ctx.fid, id) + "?preview=1"} />
        ) : (
          <>
            <Icon />
            <span dir="auto">
              {s?.kind || (!available && m ? "No preview" : type)}
            </span>
          </>
        )}
      </span>
      <span className="exhibitInfo">
        <span className="catalogLine">
          {type}
          {m && !available ? " · Unavailable" : ""}
          {m && tentative(m) ? " · " + m.status : ""}
          {year !== undefined && (
            <span title="Earliest linked event year"> · {year}</span>
          )}
        </span>
        <strong dir="auto">{title}</strong>
        <small dir="auto">{row.byline}</small>
      </span>
      <ChevronRight />
    </button>
  );
}
const batch = 36;
export function Sources(ctx: Props & { onRows: (rows: Selection[]) => void }) {
  const { g, attached } = ctx;
  const data = useMemo(() => catalog(g, attached), [g, attached]);
  const [section, sectionSet] = useState<"all" | "files" | "citations">("all"),
    [query, setQuery] = useState(""),
    [person, setPerson] = useState(""),
    [category, setCategory] = useState(""),
    [sort, setSort] = useState("new"),
    [view, switchView] = useState("grid"),
    [limit, setLimit] = useState(batch);
  const top = useRef<HTMLDivElement>(null);
  const options = useMemo(
    () => [...new Set(data.files.map((r) => r.type))].sort(),
    [data],
  );
  const all = useMemo(
    () => [...data.files, ...data.citations.filter((s) => !s.linked)],
    [data],
  );
  const persons = useMemo(() => {
    const ids = new Set([...all, ...data.citations].flatMap((r) => r.ids));
    return g.people
      .filter((p) => ids.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data, all, g]);
  const rows = useMemo(() => {
    const terms = normalize(query.trim()).split(/\s+/);
    return sortedRows(
      (section === "all" ? all : data[section]).filter(
        (r) =>
          (!person || r.ids.includes(person)) &&
          (!category ||
            (category === "available"
              ? r.available
              : category === "missing"
                ? r.media && !r.available
                : category === "unlinked"
                  ? r.source && !r.linked
                  : r.type === category)) &&
          terms.every((t) => r.search.includes(t)),
      ),
      sort,
    );
  }, [section, category, query, person, sort, data, all]);
  useEffect(() => {
    ctx.onRows(
      rows.map((r) => ({ kind: r.media ? "media" : "source", id: r.id })),
    );
  }, [ctx.onRows, rows]);
  const reset = () => {
    setLimit(batch);
    top.current?.scrollTo(0, 0);
  };
  const clear = () => {
    setQuery("");
    setCategory("");
    setPerson("");
    sectionSet("all");
    reset();
  };
  const filters = query || category || person;
  return (
    <div className="sourcesPage" ref={top}>
      <section className="collection">
        <div className="shelfTitle">
          <h1>Sources</h1>
          <div className="layoutSwitch">
            {[LayoutGrid, List].map((Icon, i) => (
              <button
                key={i}
                aria-label={i ? "List view" : "Grid view"}
                aria-pressed={view === (i ? "list" : "grid")}
                onClick={() => switchView(i ? "list" : "grid")}
              >
                <Icon />
              </button>
            ))}
          </div>
        </div>
        <div className="shelfBar">
          <label className="catalogSearch">
            <Search />
            <input
              type="search"
              aria-label="Search sources"
              dir="auto"
              placeholder="Search names, places, files…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                reset();
              }}
            />
          </label>
          <select
            aria-label="Filter by person"
            value={person}
            onChange={(e) => {
              setPerson(e.target.value);
              reset();
            }}
          >
            <option value="">All people</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by type or availability"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              reset();
            }}
          >
            <option value="">All types</option>
            {section !== "citations" && (
              <>
                {options.map((t) => (
                  <option key={t}>{t}</option>
                ))}
                <option value="available">Files on hand</option>
                <option value="missing">Unavailable files</option>
              </>
            )}
            {section !== "files" && (
              <option value="unlinked">Citations without files</option>
            )}
          </select>
          <label className="sortBy">
            <ArrowUpDown />
            <select
              title="Sort by the earliest linked event, title or type"
              aria-label="Sort sources"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                reset();
              }}
            >
              <option value="new">Newest event</option>
              <option value="old">Oldest event</option>
              <option value="title">Title A–Z</option>
              <option value="type">Type</option>
            </select>
          </label>
        </div>
        <div className="subbar">
          <div className="scope">
            {(["all", "files", "citations"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={section === k}
                onClick={() => {
                  sectionSet(k);
                  setCategory("");
                  reset();
                }}
              >
                {k === "all"
                  ? "Overview"
                  : k === "files"
                    ? "Files"
                    : "Citations"}
                <span>{k === "all" ? all.length : data[k].length}</span>
              </button>
            ))}
          </div>
          {filters && (
            <button onClick={clear}>
              <X />
              Clear filters
            </button>
          )}
        </div>
        <div className="catalogCount" role="status">
          {rows.length} {rows.length === 1 ? "result" : "results"}
        </div>
        {rows.length ? (
          <div className={"exhibits " + view}>
            {rows.slice(0, limit).map((row) => (
              <Exhibit key={row.type + ":" + row.id} row={row} ctx={ctx} />
            ))}
          </div>
        ) : (
          <div className="emptyShelf">
            <Files />
            <h2>{all.length ? "No matching sources" : "No sources yet"}</h2>
            {all.length ? (
              <button className="soft" onClick={clear}>
                Show everything
              </button>
            ) : (
              <p>
                {ctx.mode === "host"
                  ? "This edition has no shared sources."
                  : "Add a citation in sources/ or a file record in media/ with its original in documents/."}
              </p>
            )}
          </div>
        )}
        {limit < rows.length && (
          <button
            className="moreRecords soft"
            onClick={() => setLimit(limit + batch)}
          >
            Show more · {rows.length - limit} remaining
          </button>
        )}
      </section>
    </div>
  );
}
