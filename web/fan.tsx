import { memo, useState } from "react";
import type { Graph, Person } from "../src/graph";
import { file, rtl, tentative, years, type Props } from "./common";
import { ui } from "./language";

const rad = Math.PI / 180;
const core = 74;
const ring = 112;

const point = (r: number, a: number) => [
  r * Math.sin(a * rad),
  -r * Math.cos(a * rad),
];
const palette = ["#cfbda5", "#afd6b2", "#a2bece", "#d3abae"];

type Sector = {
  path: string;
  person: Person;
  depth: number;
  start: number;
  end: number;
  color: string;
  uncertain: boolean;
};

// Slots belong to paths, not identities. An ancestor shared by two branches
// appears in both. Never manufacture people for gaps or infer parental sex.
export function fanLayout(g: Graph, focus: string, portrait = false) {
  // Wrap around the centre on narrow screens to use the available height.
  const spread = portrait ? 152 : 106;
  const people = new Map(g.people.map((p) => [p.id, p]));
  const parents = new Map<string, Graph["relationships"]>();
  for (const r of g.relationships) {
    if (r.kind !== "parent" || !people.has(r.from)) continue;
    const list = parents.get(r.to) ?? [];
    if (!list.some((a) => a.from === r.from)) list.push(r);
    parents.set(r.to, list);
  }
  const sectors: Sector[] = [];
  let depth = 0,
    truncated = false;
  function visit(child: Sector, seen: Set<string>, branch: number) {
    if (sectors.length >= 2048) {
      truncated = true;
      return;
    }
    sectors.push(child);
    depth = Math.max(child.depth, depth);
    const links = parents.get(child.person.id) ?? [];
    if (!links.length) return;
    if (child.depth >= 9) {
      truncated = true;
      return;
    }
    const angle = (child.end - child.start) / Math.max(2, links.length);
    links.forEach((r, i) => {
      if (seen.has(r.from)) return;
      const person = people.get(r.from)!;
      const family =
        child.depth === 0 ? i * 2 : child.depth === 1 ? branch + i : branch;
      const color =
        child.depth === 0
          ? ["#c5b699", "#9db5bc"][i % 2]
          : palette[family % palette.length];
      visit(
        {
          path: child.path + i + "/",
          person,
          depth: child.depth + 1,
          start: child.start + i * angle,
          end: child.start + (i + 1) * angle,
          color,
          uncertain: tentative(r) || tentative(person),
        },
        new Set([...seen, r.from]),
        family,
      );
    });
  }
  const root = people.get(focus);
  if (root)
    visit(
      {
        path: "/",
        person: root,
        depth: 0,
        start: -spread,
        end: spread,
        color: "var(--paper)",
        uncertain: tentative(root),
      },
      new Set([focus]),
      0,
    );
  const radius = core + ring * depth;
  const bottom = Math.max(core, point(radius, spread)[1]);
  return { sectors, depth, radius, bottom, truncated, portrait };
}

// Include the arcs' extrema as well as their endpoints. Sparse fans can be
// heavily off-center when just one line extends into earlier generations.
export function fanBounds(sectors: Sector[], path = "/") {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const s of sectors) {
    if (!s.path.startsWith(path)) continue;
    if (!s.depth) {
      left = top = -core;
      right = bottom = core;
      continue;
    }
    const outer = core + s.depth * ring;
    for (const a of [s.start, s.end, -90, 0, 90]) {
      if (a < s.start || a > s.end) continue;
      for (const r of [outer - ring, outer]) {
        const [x, y] = point(r, a);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  return { left, right, top, bottom };
}

function wedge(
  { start: a, end: b, depth }: Sector,
  thickness = ring,
  outer = core + ring * depth,
) {
  const inner = outer - thickness;
  return `M${point(inner, a)} L${point(outer, a)} A${outer},${outer} 0 0 1 ${point(outer, b)} L${point(inner, b)} A${inner},${inner} 0 0 0 ${point(inner, a)}Z`;
}

// Keep earlier generations visible as a narrow continuation of each branch.
// The preview is a shortcut to the full-size sectors, not a second set of profiles.
export function branchPreview(pedigree: ReturnType<typeof fanLayout>) {
  const extra = pedigree.depth - 2;
  if (!pedigree.portrait || extra < 1) return null;
  const thickness = Math.min(15, 45 / extra);
  const arcs = pedigree.sectors
    .filter((s) => s.depth > 2)
    .map((s) => ({
      ...s,
      shape: wedge(
        s,
        thickness,
        core + 2 * ring + 4 + (s.depth - 2) * thickness,
      ),
      branch: s.path.split("/").slice(0, 3).join("/") + "/",
    }));
  return { arcs, padding: 4 + extra * thickness };
}

function labelLines(name: string, split = false) {
  if ((!split && name.length <= 9) || !name.includes(" ")) return [name];
  const spaces = [...name.matchAll(/\s+/g)].map((m) => m.index!);
  const cut = spaces.sort(
    (a, b) => Math.abs(name.length / 2 - a) - Math.abs(name.length / 2 - b),
  )[0];
  return [name.slice(0, cut), name.slice(cut).trim()];
}

function Caption({
  sector: s,
  large,
  portrait,
}: {
  sector: Sector;
  large: boolean;
  portrait?: string;
}) {
  const [broken, fail] = useState("");
  const angle = (s.start + s.end) / 2;
  const r = s.depth ? core + ring * (s.depth - 0.5) : 0;
  const [x, y] = point(r, angle);
  const narrow = (s.end - s.start) * rad * (r - ring / 2);
  const rotate = s.depth < 4 ? 0 : angle + (angle < 0 ? 90 : -90);
  const width = s.depth === 0 ? 119 : large ? 105 : s.depth < 3 ? 97 : 102;
  const lines =
    s.depth >= 3 && narrow < 36
      ? [s.person.name]
      : labelLines(s.person.name, large);
  const year =
    s.person.born || s.person.died ? years(s.person).replace(/ – /g, "–") : "";
  const date = year && !large && (s.depth < 3 || narrow > 51);
  const photoSizes = large ? [48, 42, 42] : [46, 34, 34, 29];
  const sizePhoto =
    portrait && broken !== portrait ? (photoSizes[s.depth] ?? 0) : 0;
  const height = sizePhoto
    ? (s.depth === 0 ? 124 : large ? 101 : 94) - sizePhoto - 6
    : s.depth < 3
      ? 90
      : narrow - Math.min(5, narrow * 0.15);
  const fontSizes = large ? [26, 23, 23] : [22, 18.5, 18.5];
  const size = Math.min(
    fontSizes[s.depth] ?? 16.5,
    height / (lines.length * 1.1 + (date ? 1 : 0)),
    width /
      ((large && rtl(s.person.name) ? 0.56 : 0.61) *
        Math.max(...lines.map((l) => l.length))),
  );
  if (size < 3) return null;
  const step = size * 1.06;
  const top = (-(lines.length - 1) * step) / 2 - (date ? size * 0.51 : 0);
  return (
    <g
      transform={`translate(${x} ${y + (sizePhoto ? sizePhoto / 2 + 3 : 0)}) rotate(${rotate})`}
      textAnchor="middle"
      fill="#20231f"
      pointerEvents="none"
    >
      {sizePhoto > 0 && (
        <image
          x={-sizePhoto / 2}
          y={top - size * 0.61 - 5 - sizePhoto}
          height={sizePhoto}
          width={sizePhoto}
          clipPath="circle(50%)"
          href={portrait}
          preserveAspectRatio="xMidYMid slice"
          onError={() => fail(portrait!)}
        />
      )}
      {lines.map((l, i) => (
        <text
          key={i}
          direction={rtl(s.person.name) ? "rtl" : "ltr"}
          y={top + i * step + size * 0.32}
          fontSize={size}
          fontWeight={large || !s.depth ? 600 : 500}
          fontFamily="var(--serif)"
        >
          {l}
        </text>
      ))}
      {date && (
        <text
          y={top + lines.length * step + size * 0.28}
          fontSize={Math.min(13.5, size * 0.76, width / (year.length * 0.6))}
          className="fanYear"
          opacity=".76"
        >
          {year}
        </text>
      )}
    </g>
  );
}

export const Fan = memo(function Fan({
  chart,
  pick,
  scale,
  portraits,
  preview,
  compact,
  expand,
}: {
  preview: ReturnType<typeof branchPreview>;
  compact: boolean;
  expand: (path: string) => void;
  chart: ReturnType<typeof fanLayout>;
  pick: Props["pick"];
  scale: number;
  portraits: Props["portraits"];
}) {
  const [active, trace] = useState("");
  const { radius, bottom, sectors } = chart;
  return (
    <svg
      data-detail={scale < 0.45 ? "small" : scale < 0.68 ? "medium" : "full"}
      className="fanArt"
      width={radius * 2 + 8}
      height={radius + bottom + 8}
      style={{ left: -radius - 4, top: -radius - 4 }}
      viewBox={`${-radius - 4} ${-radius - 4} ${radius * 2 + 8} ${radius + bottom + 8}`}
      aria-label={ui("Ancestor fan")}
      onPointerLeave={() => trace("")}
    >
      <defs>
        <pattern
          id="uncertainLink"
          patternUnits="userSpaceOnUse"
          width="7"
          height="7"
          patternTransform="rotate(35)"
        >
          <path
            d="M0 0 V7"
            stroke="#274138"
            strokeOpacity=".27"
            strokeWidth="2"
          />
        </pattern>
      </defs>
      {preview && (
        <g className="fanPreview" aria-hidden="true">
          {preview.arcs.map((s) => (
            <g key={s.path} onClick={() => expand(s.branch)}>
              <path
                d={s.shape}
                fill={s.color}
                fillOpacity={Math.max(0.5, 1 - (s.depth - 3) * 0.13)}
                stroke="var(--paper)"
                strokeWidth={2}
              />
              {s.uncertain && <path d={s.shape} fill="url(#uncertainLink)" />}
            </g>
          ))}
        </g>
      )}
      {sectors.map((s) => {
        const name = [
          s.person.name,
          years(s.person),
          s.uncertain ? ui("Uncertain") : "",
        ]
          .filter(Boolean)
          .join(", ");
        const photo = portraits.get(s.person.id);
        const shape = s.depth ? wedge(s) : "";
        const open = () => pick("person", s.person.id);
        return (
          <g
            key={s.path}
            className="fanPerson"
            data-depth={s.depth}
            data-name={s.person.name}
            role="button"
            tabIndex={0}
            aria-label={name}
            onClick={open}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") trace(s.path);
            }}
            onPointerLeave={() => trace("")}
            onFocus={() => trace(s.path)}
            onBlur={() => trace("")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                open();
              }
            }}
            opacity={
              active && !active.startsWith(s.path) && !s.path.startsWith(active)
                ? 0.72
                : 1
            }
          >
            {s.depth ? (
              <>
                <path
                  className="sector"
                  d={shape}
                  fill={s.color}
                  fillOpacity={Math.max(0.48, 1 - (s.depth - 1) * 0.105)}
                />
                {s.uncertain && <path d={shape} fill="url(#uncertainLink)" />}
              </>
            ) : (
              <>
                <circle className="sector" r={core} fill={s.color} />
                {s.uncertain && (
                  <circle
                    r={core - 6}
                    fill="none"
                    stroke="var(--foil)"
                    strokeDasharray="4 4"
                  />
                )}
              </>
            )}
            <Caption
              sector={s}
              large={compact && s.depth <= 2 && scale < 0.84}
              portrait={photo ? file("", photo) + "?preview=1" : undefined}
            />
          </g>
        );
      })}
    </svg>
  );
});
