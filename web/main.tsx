import { createRoot } from "react-dom/client";
import { useState, useEffect, lazy, Suspense } from "react";
import {
  Search,
  Plus,
  LogOut,
  MessageCircle,
  ArrowRight,
  Send,
} from "lucide-react";
import { Brand, Sheet, CopyText, type Selection } from "./common";
import type { Graph } from "../src/graph";
import { Tree } from "./tree";
import { Timeline, Find, Detail } from "./history";
import { Sources } from "./sources";
import { Loading } from "./loading";
import "./style.css";
import "./sources.css";
const Globe = lazy(() => import("./globe").then((m) => ({ default: m.Globe })));
const views = ["Tree", "Timeline", "Globe", "Sources"];
type Data = {
  graph: Graph;
  attached: string[];
  mode: "serve" | "host" | "demo";
  site: { start: string; accent: string; contributions: boolean };
  ai: boolean;
  web: boolean;
};
type Chunk = { label: string; url?: string };
type Turn = { role: "user" | "assistant"; text: string; chunks?: Chunk[] };
const prompt =
  "Read AGENTS.md and schema/FORMAT.md. Organize the family materials I selected in this folder, including original files, citations, contradictions, previous searches and the next step for each open question. Preserve originals. Validate and report missing material. Keep it private.";
async function request(path: string, body?: object) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Family": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (r.status === 401 && path !== "login") throw Error("locked");
  const data = await r.json();
  if (!r.ok) throw Error(data.error || "Please try again.");
  return data;
}
function App() {
  const [data, set] = useState<Data>(),
    [error, err] = useState("");
  useEffect(() => {
    request("tree")
      .then(set)
      .catch((e) => err(e.message));
  }, []);
  if (data) return <Explorer data={data} />;
  const route = location.hash.slice(1).split("/")[0];
  if (!error)
    return <Loading header view={views.includes(route) ? route : "Tree"} />;
  return (
    <main className="front entrance">
      <header>
        <Brand />
      </header>
      {error !== "locked" ? (
        <div className="paper">
          <p role="alert">{error}</p>
          <button className="solid" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      ) : (
        <Unlock />
      )}
    </main>
  );
}
function Unlock() {
  const [error, err] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      className="paper"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          await request("login", {
            password: new FormData(e.currentTarget).get("password"),
          });
          location.reload();
        } catch (e: any) {
          err(e.message);
          wait(false);
        }
      }}
    >
      <h2>Our family archive</h2>
      <label>
        Family password
        <input
          autoComplete="current-password"
          name="password"
          type="password"
          required
        />
      </label>
      <button disabled={busy} className="solid">
        Open archive <ArrowRight />
      </button>
      {error && <small role="alert">{error}</small>}
    </form>
  );
}
function Explorer({ data }: { data: Data }) {
  const { graph: g, site, mode } = data;
  const [panel, open] = useState(""),
    [target, person] = useState(""),
    [draft, write] = useState(""),
    [turns, chat] = useState<Turn[]>([]);
  const read = () => {
    const [v, f, kind, id] = location.hash.slice(1).split("/");
    return {
      view: !g.people.length ? "Sources" : views.includes(v) ? v : site.start,
      focus: g.people.some((p) => p.id === f) ? f : g.root || "",
      history: kind && id ? [{ kind, id } as Selection] : [],
    };
  };
  const [shelf, setShelf] = useState<Selection[]>([]);
  const [nav, update] = useState(read);
  const { history, focus, view } = nav;
  const selected = history.at(-1);
  const index =
    selected && view === "Sources" && history.length === 1
      ? shelf.findIndex((r) => r.kind === selected.kind && r.id === selected.id)
      : -1;
  const go = (v: string, f = focus, h: Selection[] = []) => {
    const last = h.at(-1);
    window.history.replaceState(
      null,
      "",
      "#" + [v, f, ...(last ? [last.kind, last.id] : [])].join("/"),
    );
    update({ view: v, focus: f, history: h });
    open("");
  };
  useEffect(() => {
    document.title = g.title;
    const hash = () => update(read());
    window.addEventListener("hashchange", hash);
    return () => window.removeEventListener("hashchange", hash);
  }, []);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !panel &&
        !selected &&
        !(
          e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable]")
        )
      ) {
        e.preventDefault();
        open("Search");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [panel, selected]);
  const contribute = (id = "", text = "") => {
    person(id);
    write(text);
    open("Add a memory");
  };
  const ctx = {
    g,
    fid: "",
    pick: (kind: Selection["kind"], id: string) =>
      go(view, focus, [...history, { kind, id }]),
    focus,
    attached: data.attached,
    mode,
    onFocus: (id: string) => go("Tree", id),
  };
  if (!g.people.length && !g.media.length && !g.sources.length)
    return (
      <main className="front">
        <header>
          <Brand />
        </header>
        <div className="paper begin">
          <small>Private workspace</small>
          <h2>Your archive is ready.</h2>
          <p>
            Open your family folder in Codex or Claude Code. Add your notes or a
            few names and give your agent this prompt.
          </p>
          <CopyText text={prompt} label="Copy migration prompt" />
          <details>
            <summary>Read the prompt</summary>
            <p>{prompt}</p>
          </details>
          <button className="solid" onClick={() => location.reload()}>
            Load my tree <ArrowRight />
          </button>
        </div>
      </main>
    );
  return (
    <main className="explorer" data-accent={site.accent}>
      <header>
        <div className="familyTitle">
          <a href="/" aria-label="Home">
            <img src="/swallow.svg" alt="" />
          </a>
          <div>
            <strong dir="auto">{g.title}</strong>
            <small>
              {mode === "demo"
                ? "Fictional example"
                : mode === "host"
                  ? "Family edition"
                  : "Private preview"}
            </small>
          </div>
        </div>
        <nav aria-label="View">
          {(g.people.length ? views : ["Sources"]).map((v) => (
            <button
              key={v}
              aria-current={view === v ? "page" : undefined}
              onClick={() => go(v)}
            >
              {v}
            </button>
          ))}
        </nav>
        <div className="topActions">
          <button
            aria-label="Search"
            title="Search"
            onClick={() => open("Search")}
          >
            <Search />
          </button>
          {data.ai && (
            <button
              className="soft"
              aria-label="Ask the archive"
              onClick={() => open("Ask the archive")}
            >
              <MessageCircle />
              <span>Ask</span>
            </button>
          )}
          {site.contributions && (
            <button
              className="soft"
              aria-label="Add a memory"
              onClick={() => contribute()}
            >
              <Plus />
              <span>Add a memory</span>
            </button>
          )}
          {mode === "host" && (
            <button
              title="Sign out"
              aria-label="Sign out"
              onClick={async () => {
                await request("logout");
                location.replace("/");
              }}
            >
              <LogOut />
            </button>
          )}
        </div>
      </header>
      <div className="stage" key={view}>
        {view === "Tree" ? (
          <Tree {...ctx} />
        ) : view === "Timeline" ? (
          <Timeline {...ctx} />
        ) : view === "Sources" ? (
          <Sources {...ctx} onRows={setShelf} />
        ) : (
          <Suspense fallback={<Loading view="Globe" />}>
            <Globe {...ctx} />
          </Suspense>
        )}
      </div>
      {panel ? (
        <Sheet title={panel} close={() => open("")}>
          {panel === "Search" ? (
            <Find {...ctx} />
          ) : panel === "Add a memory" ? (
            <Memory g={g} id={target} draft={draft} />
          ) : (
            <Chat
              data={data}
              turns={turns}
              chat={chat}
              propose={(text) => contribute("", text)}
            />
          )}
        </Sheet>
      ) : (
        selected && (
          <Detail
            ctx={ctx}
            selected={selected}
            browse={
              index >= 0 && shelf.length > 1
                ? {
                    index,
                    count: shelf.length,
                    jump: (i: number) => go(view, focus, [shelf[i]]),
                  }
                : undefined
            }
            close={() => go(view)}
            back={
              history.length > 1
                ? () => go(view, focus, history.slice(0, -1))
                : undefined
            }
            add={
              site.contributions && selected.kind === "person"
                ? () => contribute(selected.id)
                : undefined
            }
          />
        )
      )}
    </main>
  );
}
function Memory({ g, id, draft }: { g: Graph; id: string; draft: string }) {
  const [done, set] = useState(false),
    [error, err] = useState(""),
    [sending, busy] = useState(false);
  if (done)
    return (
      <div className="content">
        <h2>Thank you.</h2>
        <p>Your note is in the family inbox for review.</p>
      </div>
    );
  return (
    <form
      className="content"
      onSubmit={async (e) => {
        e.preventDefault();
        busy(true);
        const values = Object.fromEntries(new FormData(e.currentTarget));
        if (!values.person) delete values.person;
        try {
          await request("propose", values);
          set(true);
        } catch (e: any) {
          err(e.message);
        } finally {
          busy(false);
        }
      }}
    >
      <p>
        The archive owner reviews every suggestion before it goes into the tree.
      </p>
      <label>
        Your name
        <input name="name" maxLength={90} required />
      </label>
      <label>
        Who is it about?
        <select name="person" defaultValue={id}>
          <option value="">The family</option>
          {g.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Memory or correction
        <textarea
          dir="auto"
          name="text"
          rows={6}
          defaultValue={draft}
          maxLength={6000}
          required
        />
      </label>
      {error && <small role="alert">{error}</small>}
      <button className="solid" disabled={sending}>
        Send for review <Send />
      </button>
    </form>
  );
}
function Chat({
  data,
  turns,
  chat,
  propose,
}: {
  data: Data;
  turns: Turn[];
  chat: (t: Turn[]) => void;
  propose: (text: string) => void;
}) {
  const [question, ask] = useState(""),
    [web, search] = useState(false),
    [busy, wait] = useState(false),
    [error, err] = useState("");
  return (
    <div className="content">
      {turns.map((t, i) => (
        <article key={i}>
          <small>{t.role === "user" ? "You" : "Archive assistant"}</small>
          <p dir="auto">
            {t.chunks
              ? t.chunks.map((c, j) =>
                  c.url ? (
                    <a
                      className="cite"
                      key={j}
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {c.label}
                    </a>
                  ) : (
                    c.label
                  ),
                )
              : t.text}
          </p>
          {t.chunks && data.site.contributions && (
            <button
              className="soft"
              onClick={() =>
                propose(
                  (
                    "AI suggestion for review\n" +
                    t
                      .chunks!.map((c) =>
                        c.url ? c.label + " " + c.url : c.label,
                      )
                      .join("")
                  ).slice(0, 6000),
                )
              }
            >
              Review as a suggestion
            </button>
          )}
        </article>
      ))}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          err("");
          try {
            const { chunks }: { chunks: Chunk[] } = await request("chat", {
              question,
              web,
              history: web
                ? []
                : turns.slice(-6).map(({ role, text }) => ({
                    role,
                    text: text.slice(0, 4000),
                  })),
            });
            chat([
              ...turns,
              { role: "user", text: question },
              {
                role: "assistant",
                text: chunks.map((c) => c.label).join(""),
                chunks,
              },
            ]);
            ask("");
            search(false);
          } catch (e: any) {
            err(e.message);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Your question
          <textarea
            dir="auto"
            rows={3}
            required
            maxLength={1000}
            placeholder="What do we know about…"
            value={question}
            onChange={(e) => ask(e.target.value)}
          />
        </label>
        {data.web && (
          <label>
            <input
              type="checkbox"
              checked={web}
              onChange={(e) => search(e.target.checked)}
            />
            Search the public web for this question
          </label>
        )}
        <small>
          {web
            ? "This sends only the current question to OpenAI for web search. Leave out private details."
            : "This sends your question, recent chat and excerpts from the family edition to OpenAI. Answers can be wrong."}{" "}
          The owner pays for requests.
        </small>
        {error && <small role="alert">{error}</small>}
        <button disabled={busy} className="solid">
          {busy ? "Checking…" : web ? "Search the web" : "Ask the archive"}
        </button>
      </form>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
