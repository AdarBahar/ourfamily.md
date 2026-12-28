import { ui, isHebrew } from "./language";
import { beginTreePinch, treeScale } from "./navigation";
import {
  Fan,
  fanLayout,
  fanBounds,
  branchPreview,
  fanBands,
  labelThreshold,
  fanZoomStep,
} from "./fan";
import {
  useCallback,
  useMemo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Minus,
  Plus,
  Scan,
  ChevronUp,
  Undo2,
  Network,
  ChartPie,
  ChevronDown,
  Layers,
  GitFork,
  Expand,
  Shrink,
} from "lucide-react";

import { years, Face, Props, relative, tentative } from "./common";
import type { Graph } from "../src/graph";
type Node = { id: string; x: number; y: number; expand: boolean };
type Line = { path: string; weak: boolean };
export function layout(g: Graph, id: string, phone = false) {
  const nodes: Node[] = [],
    lines: Line[] = [];
  const up = (x: string) =>
    g.relationships.filter((r) => r.kind === "parent" && r.to === x);
  const add = (key: string, x: number, y: number, expand = false) =>
    nodes.push({ id: key, x, y, expand });
  const path = (d: string, weak = false) => lines.push({ path: d, weak });
  const link = (
    x: number,
    y: number,
    to: number,
    bottom: number,
    weak: boolean,
  ) => {
    const h = (y + bottom) / 2,
      dx = Math.sign(to - x),
      r = Math.min(15, Math.abs(to - x) / 2);
    path(
      "M" +
        x +
        " " +
        y +
        " V" +
        (h - r) +
        " q0 " +
        r +
        " " +
        dx * r +
        " " +
        r +
        " H" +
        (to - dx * r) +
        " q" +
        dx * r +
        " 0 " +
        dx * r +
        " " +
        r +
        " V" +
        bottom,
      weak,
    );
  };
  const kids = g.relationships.filter(
    (r) => r.kind === "parent" && r.from === id,
  );
  const spouse = g.relationships.find(
    (r) => r.kind === "partner" && (r.from === id || r.to === id),
  );
  const partner = spouse && relative(spouse, id);
  const joint =
    partner &&
    kids.length &&
    kids.every((c) => up(c.to).some((p) => p.from === partner));
  const step = phone ? 212 : 248;
  const x0 = partner ? -step / 2 : 0;
  add(id, x0, 0);
  if (partner) {
    add(partner, step / 2, 0, !!up(partner).length);
    path("M" + (x0 + 99) + " 0 H" + (-x0 - 99), tentative(spouse!));
  }
  kids.forEach((r, i) => {
    const x = (i - (kids.length - 1) / 2) * step;
    add(r.to, x, 182);
    link(
      joint ? 0 : x0,
      joint ? 0 : 44,
      x,
      138,
      tentative(r) ||
        (!!joint && up(r.to).some((p) => p.from === partner && tentative(p))),
    );
  });
  const parents = up(id);
  // One horizontal band per generation, including on narrow screens.
  const pitch = phone ? 108 : step;
  const widths = parents.map((r) => Math.max(step, up(r.from).length * pitch));
  const center = phone && parents.length > 1 ? 0 : x0;
  let left = center - widths.reduce((a, b) => a + b, 0) / 2;
  parents.forEach((r, i) => {
    const x = left + widths[i] / 2;
    add(r.from, x, -184);
    link(x, -140, x0, -44, tentative(r));
    const ancestors = up(r.from);
    ancestors.forEach((a, j) => {
      const xx = x + (j - (ancestors.length - 1) / 2) * pitch;
      add(a.from, xx, -368, !!up(a.from).length);
      link(xx, -324, x, -228, tentative(a));
    });
    left += widths[i];
  });
  return { nodes, lines };
}
function isShortScreen() {
  return (
    window.innerWidth <= 960 &&
    window.innerHeight <= 500 &&
    window.innerHeight < window.innerWidth
  );
}

export function Tree({
  g,
  pick,
  portraits,
  focus,
  onFocus,

  fan,
  switchView,
}: Props & { fan: boolean; switchView: (view: string) => void }) {
  const [phone, small] = useState(window.innerWidth < 650);
  const [landscape, setLandscape] = useState(isShortScreen);
  const compact = phone || landscape;
  const portrait = phone && !landscape;
  useEffect(() => {
    const resize = () => {
      small(window.innerWidth < 650);
      setLandscape(isShortScreen());
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const [limit, changeLimit] = useState<number | null>(null);
  const [branch, selectBranch] = useState("");
  const depth = limit ?? (compact ? 2 : 0);
  const pedigree = useMemo(
    () => (fan ? fanLayout(g, focus, portrait) : null),
    [fan, g, focus, portrait],
  );
  const chart = useMemo(() => {
    if (!pedigree) return null;
    if (branch) {
      const sectors = pedigree.sectors.filter((s) => s.path.startsWith(branch));
      if (sectors.length) return { ...pedigree, sectors };
    }
    if (!depth || depth >= pedigree.depth) return pedigree;
    return {
      ...pedigree,
      depth,
      truncated: false,
      sectors: pedigree.sectors.filter((s) => s.depth <= depth),
    };
  }, [depth, pedigree, branch]);
  const preview = useMemo(
    () => (pedigree && depth === 2 ? branchPreview(pedigree, compact) : null),
    [pedigree, depth, compact],
  );
  const { nodes, lines } = chart
    ? { nodes: [], lines: [] }
    : layout(g, focus, phone);
  const direction = isHebrew() ? -1 : 1;
  const viewport = useRef<HTMLDivElement>(null),
    layer = useRef<HTMLDivElement>(null);
  const pose = useRef({ x: 0, y: 0, k: 1 }),
    drag = useRef(new Map<number, [number, number]>()),
    pinch = useRef<ReturnType<typeof beginTreePinch> | null>(null),
    moved = useRef(false);
  const hint = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [fitted, setFitted] = useState(1);
  const automatic = compact && limit === null && !!preview;
  const bands = preview ? fanBands(preview, automatic ? scale : 0, fitted) : [];
  const visibleDepth =
    (chart?.depth ?? 0) +
    bands.filter((b) => b.progress >= labelThreshold).length;
  const paint = () => {
    const { x, y, k } = pose.current;
    if (hint.current) hint.current.hidden = true;
    layer.current!.style.transform =
      "translate(" + x + "px," + y + "px) scale(" + k + ")";
    setScale(k);
  };
  const branches = useMemo(
    () =>
      compact && pedigree && pedigree.depth > 2
        ? pedigree.sectors.filter(
            (s) =>
              s.depth === 2 &&
              pedigree.sectors.some(
                (child) => child.depth === 3 && child.path.startsWith(s.path),
              ),
          )
        : [],
    [compact, pedigree],
  );
  const showAll =
    chart && pedigree && (chart.depth < pedigree.depth || !!branch);
  const chooseDepth = (value: number | null) => {
    selectBranch("");
    changeLimit(value);
  };
  const expandBranch = useCallback((path: string) => {
    changeLimit(0);
    selectBranch(path);
  }, []);
  const fitFan = () => {
    if (!chart) return;
    const { width: w, height: h } = viewport.current!.getBoundingClientRect();
    const { left, right, top, bottom } = fanBounds(chart.sectors);
    const topPad = landscape ? 12 : focus !== g.root ? 64 : portrait ? 40 : 24;
    const bottomPad = portrait
      ? branches.length
        ? 136
        : 80
      : landscape
        ? 68
        : 84;
    const extent = 2 * (preview?.padding ?? 0);
    const z = Math.max(
      0.08,
      Math.min(
        branch ? 2.1 : 1.65,
        (w - (phone ? 24 : 56)) / (right - left + extent),
        (h - topPad - bottomPad) / (bottom - top + extent),
      ),
    );
    setFitted(z);
    pose.current = {
      x: w / 2 - (z * (left + right)) / 2,
      y: (h + topPad - bottomPad) / 2 - (z * (top + bottom)) / 2,
      k: z,
    };
    paint();
  };
  const fit = () => {
    const { width: w, height: h } = viewport.current!.getBoundingClientRect(),
      yy = nodes.map((n) => n.y);
    if (chart) return fitFan();
    const left = Math.min(
      ...nodes.map((n) => n.x - (phone && n.y === -368 ? 51 : 99)),
    );
    const right = Math.max(
      ...nodes.map((n) => n.x + (phone && n.y === -368 ? 51 : 99)),
    );
    const mid = (Math.min(...yy) + Math.max(...yy)) / 2;
    const z = Math.max(
      phone ? 0.65 : 0.4,
      Math.min(
        1.12,
        (w - (phone ? 16 : 80)) / (right - left),
        (h - (phone ? 172 : 116)) / (Math.max(...yy) - Math.min(...yy) + 88),
      ),
    );
    pose.current = {
      x: w / 2 - (direction * z * (left + right)) / 2,
      y: h / 2 - (phone ? 38 : 28) - z * mid,
      k: z,
    };
    paint();
  };
  const zoom = (
    factor: number,
    x = viewport.current!.clientWidth / 2,
    y = viewport.current!.clientHeight / 2,
  ) => {
    const p = pose.current,
      k = treeScale(p.k * factor, fan);
    p.x = x - ((x - p.x) * k) / p.k;
    p.y = y - ((y - p.y) * k) / p.k;
    p.k = k;
    paint();
  };
  useLayoutEffect(() => {
    const el = viewport.current!,
      ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.deltaMode === 1 ||
        (Math.abs(e.deltaY) >= 100 && Number.isInteger(e.deltaY))
      )
        zoom(
          Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.002)),
          e.clientX - r.left,
          e.clientY - r.top,
        );
      else {
        pose.current.x -= e.deltaX;
        pose.current.y -= e.deltaY;
        paint();
      }
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", wheel);
    };
  }, [focus, g, phone, direction, chart, branch, portrait, landscape, limit]);
  useLayoutEffect(() => {
    changeLimit(null);
    selectBranch("");
  }, [focus, compact]);
  const drop = (e: React.PointerEvent) => {
    if (drag.current.delete(e.pointerId)) pinch.current = null;
  };
  const people = new Map(g.people.map((p) => [p.id, p]));
  return (
    <section
      className={fan ? "tree fanTree" : "tree"}
      data-compact={
        compact && fan ? (portrait ? "portrait" : "landscape") : undefined
      }
      ref={viewport}
      aria-label={ui("Family tree")}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLSelectElement) return;
        if (e.key === "+" || e.key === "=") zoom(automatic ? fanZoomStep : 1.2);
        if (e.key === "-") zoom(0.8);
        if (e.key === "0") branch ? selectBranch("") : fit();
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          pose.current.x +=
            e.key === "ArrowRight" ? -55 : e.key === "ArrowLeft" ? 55 : 0;
          pose.current.y +=
            e.key === "ArrowDown" ? -55 : e.key === "ArrowUp" ? 55 : 0;
          paint();
        }
      }}
      onPointerDown={(e) => {
        if (hint.current) hint.current.hidden = true;
        if ((e.target as Element).closest(".treeControls,.reset,.branchList"))
          return;
        const points = drag.current;
        if (points.size >= 2) return;
        points.set(e.pointerId, [e.clientX, e.clientY]);
        moved.current = points.size > 1;
        if (points.size === 2) {
          const [a, b] = points.values();
          pinch.current = beginTreePinch(
            pose.current,
            a,
            b,
            e.currentTarget.getBoundingClientRect(),
            fan,
          );
        }
      }}
      onPointerMove={(e) => {
        const points = drag.current,
          prev = points.get(e.pointerId);
        const tip = hint.current;
        if (tip && e.pointerType === "mouse") {
          const label = (e.target as Element)
            .closest(".fanPerson")
            ?.getAttribute("data-name");
          tip.hidden = !!prev || !label;
          if (!tip.hidden && label) {
            if (tip.textContent !== label) tip.textContent = label;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = Math.max(
              8,
              Math.min(
                rect.width - tip.offsetWidth - 8,
                e.clientX - rect.left - tip.offsetWidth / 2,
              ),
            );
            const y = e.clientY - rect.top;
            tip.style.transform =
              "translate(" +
              x +
              "px," +
              (y < 56 ? y + 20 : y - tip.offsetHeight - 14) +
              "px)";
          }
        }
        if (!prev) return;
        const dx = e.clientX - prev[0],
          dy = e.clientY - prev[1];
        if (!moved.current && Math.hypot(dx, dy) < 4) return;
        moved.current = true;
        if (!e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.setPointerCapture(e.pointerId);
        points.set(e.pointerId, [e.clientX, e.clientY]);
        if (pinch.current) {
          const [a, b] = points.values();
          pose.current = pinch.current(a, b);
        } else {
          pose.current.x += dx;
          pose.current.y += dy;
        }
        paint();
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onLostPointerCapture={(e) => {
        // A child can lose implicit capture when the viewport takes over.
        if (e.target === e.currentTarget) drop(e);
      }}
      onPointerLeave={(e) => {
        if (
          e.pointerType === "mouse" &&
          !e.currentTarget.hasPointerCapture(e.pointerId)
        )
          drop(e);
        if (hint.current) hint.current.hidden = true;
      }}
      onClickCapture={(e) => {
        if (
          moved.current &&
          e.detail &&
          !(e.target as Element).closest(".treeControls,.reset,.branchList")
        ) {
          e.stopPropagation();
          moved.current = false;
        }
      }}
    >
      {chart && (
        <div
          className="fanHint"
          dir="auto"
          aria-hidden="true"
          hidden
          ref={hint}
        />
      )}
      <div className="treeControls">
        <div className="treeMode">
          {!branch && chart && pedigree && pedigree.depth > 1 && (
            <label className="layoutChoice generations">
              <Layers />
              <span>
                {visibleDepth + 1}{" "}
                <span className="unit">{ui("generations")}</span>
              </span>
              <ChevronDown />
              <select
                aria-label={ui("Tree depth")}
                value={automatic ? "auto" : chart.depth}
                onChange={(e) =>
                  chooseDepth(
                    e.target.value === "auto"
                      ? null
                      : +e.target.value === pedigree.depth
                        ? 0
                        : +e.target.value,
                  )
                }
              >
                {compact && pedigree.depth > 2 && (
                  <option value="auto">{ui("Automatic with zoom")}</option>
                )}
                {Array.from({ length: pedigree.depth }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 2} {ui("generations")}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="layoutChoice">
            {fan ? <ChartPie /> : <Network />}
            <span>{ui(fan ? "Fan chart" : "Classic tree")}</span>
            <ChevronDown />
            <select
              aria-label={ui("Tree layout")}
              value={fan ? "Fan" : "Tree"}
              onChange={(e) => switchView(e.target.value)}
            >
              <option value="Tree">
                {ui("Classic tree")} ·{" "}
                {ui("Close family, including partners and children")}
              </option>
              <option value="Fan">
                {ui("Fan chart")} · {ui("Parents and their ancestors")}
              </option>
            </select>
          </label>
        </div>
        <div className="toolbar">
          <button
            type="button"
            aria-label={ui("Zoom out")}
            onClick={() => zoom(1 / fanZoomStep)}
          >
            <Minus />
          </button>
          <span className="scaleReading" dir="ltr">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            aria-label={ui("Zoom in")}
            onClick={() => zoom(fanZoomStep)}
          >
            <Plus />
          </button>
          <button
            type="button"
            aria-label={ui("Fit tree")}
            title={ui("Fit tree")}
            onClick={() => {
              if (branch) return selectBranch("");
              fit();
              if (chart) return;
              const x = nodes.map((n) => direction * n.x),
                width = Math.max(...x) - Math.min(...x) + 240;
              const w = viewport.current!.clientWidth;
              pose.current.k = Math.min(pose.current.k, w / width);
              pose.current.x =
                w / 2 -
                (pose.current.k * (Math.max(...x) + Math.min(...x))) / 2;
              pose.current.y =
                viewport.current!.clientHeight / 2 -
                (pose.current.k *
                  (Math.max(...nodes.map((n) => n.y)) +
                    Math.min(...nodes.map((n) => n.y)))) /
                  2;
              paint();
            }}
          >
            <Scan />
          </button>
        </div>
      </div>
      {branches.length > 0 && chart && pedigree && (
        <div className="branchList">
          <button type="button" onClick={() => chooseDepth(showAll ? 0 : null)}>
            {showAll ? <Expand /> : <Shrink />}
            {showAll
              ? ui("All {count} generations").replace(
                  "{count}",
                  String(pedigree.depth + 1),
                )
              : ui("Close family")}
          </button>
          <label className="layoutChoice">
            <GitFork />
            <span>
              <bdi>
                {branches.find((s) => s.path === branch)?.person.name ??
                  ui("Branches")}
              </bdi>
            </span>
            <ChevronDown />
            <select
              aria-label={ui("Zoom to a branch")}
              value={branch}
              onChange={(e) => expandBranch(e.target.value)}
            >
              <option value="">{ui("All branches")}</option>
              {branches.map((s) => (
                <option key={s.path} value={s.path}>
                  {s.person.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {chart && (!chart.depth || chart.truncated) && (
        <div className="fanNote">
          {ui(
            chart.depth
              ? "Center on an ancestor to see earlier generations."
              : "No parents shown for this person.",
          )}
        </div>
      )}
      <div className="worldTree" ref={layer}>
        {chart ? (
          <Fan
            chart={chart}
            pick={pick}
            scale={scale}
            portraits={portraits}
            compact={compact}
            preview={preview}
            bands={bands}
            expand={expandBranch}
          />
        ) : (
          <>
            <svg className="lines" width="1" height="1" aria-hidden="true">
              {lines.map((l, i) => (
                <path
                  key={i}
                  transform={direction < 0 ? "scale(-1 1)" : undefined}
                  d={l.path}
                  strokeDasharray={l.weak ? "5 5" : undefined}
                />
              ))}
            </svg>
            {nodes.map(({ id, x, y, expand }, i) => {
              const p = people.get(id)!;
              return (
                <div
                  key={i + id}
                  className={
                    "limb" + (phone && y === -368 ? " compactAncestor" : "")
                  }
                  data-generation={y}
                  data-parents={
                    (y === -184 &&
                      g.relationships.some(
                        (r) => r.kind === "parent" && r.to === id,
                      )) ||
                    undefined
                  }
                  style={{ left: direction * x, top: y }}
                >
                  {expand && (
                    <button
                      type="button"
                      className="ascend"
                      aria-label={ui("See ancestors of") + " " + p.name}
                      onClick={() => onFocus(p.id)}
                    >
                      <ChevronUp />
                    </button>
                  )}
                  <button
                    type="button"
                    className={
                      "person" +
                      (id === focus ? " chosen" : "") +
                      (tentative(p) ? " possible" : "")
                    }
                    onClick={() => pick("person", id)}
                  >
                    <Face portraits={portraits} id={id} />
                    <strong dir="auto" title={p.name}>
                      {p.name}
                    </strong>
                    <small dir="ltr" title={years(p)}>
                      {phone && y === -368 && !p.born && !p.died
                        ? "?–?"
                        : years(p).replace(/ – /g, "–")}
                    </small>
                  </button>
                </div>
              );
            })}
          </>
        )}
      </div>
      {g.root && focus !== g.root && (
        <button
          type="button"
          className="reset soft"
          onClick={() => onFocus(g.root!)}
        >
          <Undo2 />
          {ui("Back to")} <bdi>{people.get(g.root!)?.name}</bdi>
        </button>
      )}
      {(chart?.sectors.some((s) => s.uncertain) ||
        preview?.arcs.some((s) => s.uncertain) ||
        lines.some((l) => l.weak) ||
        nodes.some((n) => tentative(people.get(n.id)!))) && (
        <div className="treeLegend">
          <i />
          {ui("Uncertain")}
        </div>
      )}
    </section>
  );
}
