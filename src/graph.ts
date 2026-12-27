import { z } from "zod";
import { key, studyBatch, mergeStudy, type Study } from "./study.ts";
import { dating, dateYears } from "./dates.ts";
export { key };
export const format = 2 as const;
const line = z.string().trim().min(1).max(450),
  text = z.string().trim().min(1).max(20000),
  ids = z.array(key).max(1000),
  year = z.number().int().min(-5000).max(2200);
const record = { id: key, private: z.boolean().optional() };
const cited = {
  ...record,
  sources: ids.optional(),
  status: z.enum(["documented", "reported", "possible", "disputed"]).optional(),
};
const name = {
  name: line,
  aliases: z.array(line).optional(),
  names: z
    .array(
      z.strictObject({
        value: line,
        kind: line,
        language: line.optional(),
        script: line.optional(),
        when: dating.optional(),
        sources: ids.optional(),
      }),
    )
    .optional(),
};
export const schemas = {
  people: z.strictObject({
    ...cited,
    ...name,
    born: line.optional(),
    died: line.optional(),
    life: z.enum(["living", "deceased", "unknown"]).optional(),
    summary: text.optional(),
    question: text.optional(),
  }),
  relationships: z.strictObject({
    ...cited,
    from: key,
    to: key,
    kind: z.enum([
      "parent",
      "partner",
      "sibling",
      "cousin",
      "guardian",
      "uncle_aunt",
    ]),
    lineage: z
      .enum(["biological", "adoptive", "foster", "step", "unknown"])
      .optional(),
    note: text.optional(),
  }),
  places: z.strictObject({
    ...record,
    ...name,
    country: line.optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    precision: line.optional(),
  }),
  events: z.strictObject({
    ...cited,
    people: ids,
    kind: line,
    date: line.optional(),
    year: year.optional(),
    endYear: year.optional(),
    when: dating.optional(),
    roles: z.array(z.strictObject({ person: key, role: line })).optional(),
    text,
    locations: z
      .array(
        z.strictObject({
          place: key,
          role: z.enum([
            "site",
            "origin",
            "destination",
            "record",
            "context",
            "possible",
            "burial",
          ]),
        }),
      )
      .optional(),
    accounts: z
      .array(
        z.strictObject({
          person: key,
          text,
          sources: ids.optional(),
          status: cited.status,
        }),
      )
      .optional(),
  }),
  sources: z.strictObject({
    ...record,
    title: line,
    citation: text.optional(),
    repository: line.optional(),
    collection: line.optional(),
    reference: line.optional(),
    accessed: z.iso.date().optional(),
    kind: line.optional(),
    url: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .optional(),
  }),
  media: z.strictObject({
    ...cited,
    filename: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[^/\\\x00]+$/)
      .optional(),
    caption: text,
    transcription: text.optional(),
    translation: text.optional(),
    people: ids,
    events: ids.optional(),
    kind: z.enum(["portrait", "document", "photo", "audio", "pdf"]).optional(),
  }),
  notes: z.strictObject({
    ...cited,
    kind: z.enum(["research", "memory", "anecdote"]).optional(),
    people: ids,
    text,
    by: line.optional(),
    date: line.optional(),
  }),
};
export const groups = Object.keys(schemas) as (keyof typeof schemas)[];
export const publicBatch = z.strictObject({
  version: z.literal(format).optional(),
  title: line.optional(),
  root: key.optional(),
  ...(Object.fromEntries(
    groups.map((k) => [k, z.array(schemas[k]).max(10000).optional()]),
  ) as {
    [K in keyof typeof schemas]: z.ZodOptional<z.ZodArray<(typeof schemas)[K]>>;
  }),
});
export const batch = publicBatch.extend({ study: studyBatch.optional() });
export type Batch = z.infer<typeof batch>;
export type Graph = {
  version?: typeof format;
  study?: Study;
  title: string;
  root?: string;
} & {
  [K in keyof typeof schemas]: z.infer<(typeof schemas)[K]>[];
};
export type Person = Graph["people"][number];
export type Entry = Graph["events"][number];
export type Place = Graph["places"][number];
export type Media = Graph["media"][number];
export class Problem extends Error {
  constructor(
    message: string,
    public code = 400,
  ) {
    super(message);
  }
}
export function check(ok: unknown, message: string, code = 400): asserts ok {
  if (!ok) throw new Problem(message, code);
}
export function empty(title: string): Graph {
  return {
    version: format,
    title,
    people: [],
    relationships: [],
    places: [],
    events: [],
    media: [],
    sources: [],
    notes: [],
  };
}
export const counts = (g: Graph) =>
  Object.fromEntries(groups.map((k) => [k, g[k].length]));
export function merge(old: Graph, input: unknown): Graph {
  const parsed = batch.safeParse(input);
  if (!parsed.success)
    throw new Problem(
      parsed.error.issues
        .slice(0, 4)
        .map((e) => e.path.join(".") + " " + e.message)
        .join(", "),
    );
  const b = parsed.data,
    g: Graph = {
      ...old,
      version: format,
      title: b.title || old.title,
      root: b.root || old.root,
    };
  for (const k of groups) {
    const rows = new Map<string, any>(old[k].map((i) => [i.id, i])),
      seen = new Set<string>();
    for (const i of b[k] || []) {
      check(!seen.has(i.id), "Duplicate " + k + " ID " + i.id);
      seen.add(i.id);
      rows.set(i.id, { ...rows.get(i.id), ...i });
    }
    check(rows.size <= 10000, "Too many " + k);
    (g as any)[k] = [...rows.values()];
  }
  g.root ??= g.people[0]?.id;
  if (b.study || old.study) {
    const targets = new Set(
      groups.flatMap((k) => g[k].map((i) => k + ":" + i.id)),
    );
    g.study = mergeStudy(old.study || {}, b.study || {}, targets, check);
  }
  const people = new Set(g.people.map((p) => p.id)),
    places = new Set(g.places.map((p) => p.id)),
    sources = new Set(g.sources.map((s) => s.id)),
    events = new Set(g.events.map((e) => e.id));
  if (g.root) check(people.has(g.root), "Unknown root " + g.root);
  const refs = (a: string[] | undefined, set: Set<string>, id: string) => {
    for (const x of a || [])
      check(set.has(x), "Missing reference " + x + " on " + id);
  };
  for (const item of [
    ...g.people,
    ...g.relationships,
    ...g.events,
    ...g.media,
    ...g.notes,
  ])
    refs(item.sources, sources, item.id);
  for (const i of [...g.events, ...g.media, ...g.notes])
    refs(i.people, people, i.id);
  for (const i of g.media) refs(i.events, events, i.id);
  function validDate(d: z.infer<typeof dating>) {
    const n = d.normalized;
    if (n && "start" in n)
      check(
        n.start.slice(0, Math.min(n.start.length, n.end.length)) <=
          n.end.slice(0, Math.min(n.start.length, n.end.length)),
        "Reversed interval",
      );
    if (n && "dates" in n)
      check(new Set(n.dates).size === n.dates.length, "Repeated date");
  }
  for (const row of [...g.people, ...g.places])
    for (const n of row.names || []) {
      refs(n.sources, sources, row.id);
      if (n.when) validDate(n.when);
    }
  for (const e of g.events) {
    for (const r of e.roles || [])
      check(
        e.people.includes(r.person),
        "Role outside event participants " + e.id,
      );
    if (e.when) {
      validDate(e.when);
      const ys = dateYears(e.when);
      check(
        !e.date || e.date === e.when.original,
        "Conflicting event label " + e.id,
      );
      check(
        e.year == null || ys[0] === e.year,
        "Conflicting event year " + e.id,
      );
      check(
        e.endYear == null ||
          (e.when.normalized &&
            "start" in e.when.normalized &&
            ys[1] === e.endYear),
        "Conflicting end year " + e.id,
      );
    }
    refs(
      e.locations?.map((l) => l.place),
      places,
      e.id,
    );
    for (const a of e.accounts || []) {
      refs([a.person], people, e.id);
      refs(a.sources, sources, e.id);
    }
    if (e.endYear != null && e.year != null)
      check(e.endYear >= e.year, "Reversed years " + e.id);
  }
  for (const l of g.places)
    check(
      (l.lng == null) === (l.lat == null),
      "Need both coordinates on " + l.id,
    );
  const children = new Map<string, string[]>(),
    links = new Set<string>();
  for (const r of g.relationships) {
    refs([r.from, r.to], people, r.id);
    check(r.from !== r.to, "Self relationship " + r.id);
    check(!r.lineage || r.kind === "parent", "Lineage only applies to parents");
    const pair = [r.from, r.to];
    if (["partner", "cousin", "sibling"].includes(r.kind)) pair.sort();
    const tag = r.kind + "|" + pair.join("|");
    check(!links.has(tag), "Repeated relationship " + r.id);
    links.add(tag);
    if (r.kind === "parent")
      children.set(r.from, [...(children.get(r.from) || []), r.to]);
  }
  const done = new Set(),
    visiting = new Set();
  function visit(x: string, depth: number) {
    check(
      !visiting.has(x) && depth < 250,
      "Parent cycle or excessive depth near " + x,
    );
    if (done.has(x)) return;
    visiting.add(x);
    for (const child of children.get(x) || []) visit(child, depth + 1);
    visiting.delete(x);
    done.add(x);
  }
  for (const x of people) visit(x, 0);
  check(
    new TextEncoder().encode(JSON.stringify(g)).length <= 6000000,
    "Atlas exceeds 6 MB of text. Store files separately.",
  );
  return g;
}
// Materialize the family snapshot only after the owner has inspected it.
export function project(
  g: Graph,
  includeLiving = false,
  includeFiles = false,
): Graph {
  const people = g.people.filter(
    (p) => !p.private && (includeLiving || p.life === "deceased"),
  );
  const visible = new Set(people.map((p) => p.id));
  const shown = (x: { private?: boolean; people: string[] }) =>
    !x.private &&
    x.people.length > 0 &&
    x.people.every((id) => visible.has(id));
  const hiddenPlaces = new Set(
    g.places.filter((p) => p.private).map((p) => p.id),
  );
  const events = g.events.filter(
    (e) =>
      shown(e) &&
      e.accounts?.every((a) => visible.has(a.person)) !== false &&
      e.locations?.every((l) => !hiddenPlaces.has(l.place)) !== false,
  );
  const places = new Set(
    events.flatMap((e) => e.locations?.map((l) => l.place) || []),
  );
  const shownEvents = new Set(events.map((e) => e.id));
  const out: Graph = {
    version: format,
    title: g.title,
    people,
    root: visible.has(g.root || "") ? g.root : people[0]?.id,
    relationships: g.relationships.filter(
      (r) => !r.private && visible.has(r.from) && visible.has(r.to),
    ),
    notes: g.notes.filter((n) => shown(n) || (!n.private && !n.people.length)),
    media: includeFiles
      ? g.media.filter(
          (m) =>
            shown(m) && m.events?.every((id) => shownEvents.has(id)) !== false,
        )
      : [],
    events,
    places: g.places.filter((p) => places.has(p.id)),
    sources: [] as Graph["sources"],
  };
  const used = new Set<string>(),
    ok = new Set(g.sources.filter((s) => !s.private).map((s) => s.id));
  function trim<T extends { sources?: string[] }>(x: T) {
    return {
      ...x,
      sources: x.sources?.filter((s) => {
        if (ok.has(s)) {
          used.add(s);
          return true;
        }
        return false;
      }),
    };
  }
  function trimNames<T extends Person | Place>(p: T) {
    if (!p.names) return p;
    return { ...p, names: p.names.map(trim) };
  }
  out.people = out.people.map(trim).map(trimNames);
  out.places = out.places.map(trimNames);
  out.events = out.events.map((e) => ({
    ...trim(e),
    accounts: e.accounts?.map(trim),
  }));
  out.media = out.media.map(({ filename, ...m }) => trim(m));
  out.notes = out.notes.map(trim);
  out.relationships = out.relationships.map(trim);
  out.sources = g.sources.filter((s) => used.has(s.id));
  return out;
}
