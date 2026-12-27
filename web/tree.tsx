import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, Scan, ChevronUp, Undo2 } from "lucide-react";
import { years, file, Props, relative, tentative } from "./common";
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
  const x0 = partner ? -123 : 0;
  add(id, x0, 0);
  if (partner) {
    add(partner, 123, 0, !!up(partner).length);
    path("M-24 0 H24", tentative(spouse!));
  }
  kids.forEach((r, i) => {
    const x = (i - (kids.length - 1) / 2) * 238;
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
  if (
    phone &&
    parents.length <= 2 &&
    parents.every((p) => up(p.from).length <= 2)
  ) {
    parents.forEach((r, i) => {
      const x = parents.length === 2 ? (i === 0 ? -113 : 113) : 0;
      add(r.from, x, -168);
      link(x, -124, x0, -44, tentative(r));
      const grandparents = up(r.from),
        dir = i === 0 ? -1 : 1;
      grandparents.forEach((a, j) => {
        const y = -335 - j * 121;
        add(a.from, x, y, !!up(a.from).length);
        if (j === 0) link(x, y + 44, x, -212, tentative(a));
        else
          path(
            "M" +
              (x + dir * 99) +
              " " +
              y +
              " h" +
              dir * 5 +
              " q" +
              dir * 10 +
              " 0 " +
              dir * 10 +
              " 10 V-260 q0 10 " +
              -dir * 10 +
              " 10 H" +
              x +
              " V-212",
            tentative(a),
          );
      });
    });
    return { nodes, lines };
  }
  const widths = parents.map((r) => Math.max(1, up(r.from).length) * 233);
  let left = x0 - widths.reduce((a, b) => a + b, 0) / 2;
  parents.forEach((r, i) => {
    const x = left + widths[i] / 2;
    add(r.from, x, -184);
    link(x, -140, x0, -44, tentative(r));
    up(r.from).forEach((a, j) => {
      const xx = left + (j + 0.5) * 233;
      add(a.from, xx, -368, !!up(a.from).length);
      link(xx, -324, x, -228, tentative(a));
    });
    left += widths[i];
  });
  return { nodes, lines };
}
export function Tree({ g, pick, fid, focus, onFocus, attached }: Props) {
  const [phone, small] = useState(window.innerWidth < 650);
  useEffect(() => {
    const resize = () => small(window.innerWidth < 650);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const { nodes, lines } = layout(g, focus, phone);
  const viewport = useRef<HTMLDivElement>(null),
    layer = useRef<HTMLDivElement>(null);
  const pose = useRef({ x: 0, y: 0, k: 1 }),
    drag = useRef(new Map<number, [number, number]>()),
    moved = useRef(false);
  const [scale, setScale] = useState(1);
  const paint = () => {
    const { x, y, k } = pose.current;
    layer.current!.style.transform =
      "translate(" + x + "px," + y + "px) scale(" + k + ")";
    setScale(k);
  };
  const fit = () => {
    const { width: w, height: h } = viewport.current!.getBoundingClientRect(),
      xx = nodes.map((n) => n.x),
      yy = nodes.map((n) => n.y);
    const k = Math.max(
      0.38,
      Math.min(
        1.24,
        (w - 68) / (Math.max(...xx) - Math.min(...xx) + 210),
        (h - 164) / (Math.max(...yy) - Math.min(...yy) + 122),
      ),
    );
    const z =
      w < 650
        ? Math.max(
            0.59,
            Math.min(
              1,
              (w - 18) / 464,
              (h - 120) / (Math.max(...yy) - Math.min(...yy) + 121),
            ),
          )
        : k;
    pose.current = {
      x: w / 2 - z * (w < 650 ? 0 : (Math.max(...xx) + Math.min(...xx)) / 2),
      y: h / 2 - 8 - (z * (Math.max(...yy) + Math.min(...yy))) / 2,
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
      k = Math.max(0.18, Math.min(3, p.k * factor));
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
  }, [focus, g, phone]);
  const drop = (e: React.PointerEvent) => drag.current.delete(e.pointerId);
  const people = new Map(g.people.map((p) => [p.id, p]));
  return (
    <section
      className="tree"
      ref={viewport}
      aria-label="Family tree"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "+" || e.key === "=") zoom(1.2);
        if (e.key === "-") zoom(0.8);
        if (e.key === "0") fit();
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
        if ((e.target as Element).closest(".toolbar,.reset")) return;
        drag.current.set(e.pointerId, [e.clientX, e.clientY]);
        moved.current = drag.current.size > 1;
      }}
      onPointerMove={(e) => {
        const points = drag.current,
          prev = points.get(e.pointerId);
        if (!prev) return;
        const dx = e.clientX - prev[0],
          dy = e.clientY - prev[1];
        if (!moved.current && Math.hypot(dx, dy) < 4) return;
        moved.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        const other = [...points].find(([i]) => i !== e.pointerId)?.[1];
        if (other) {
          const rect = e.currentTarget.getBoundingClientRect();
          zoom(
            Math.hypot(e.clientX - other[0], e.clientY - other[1]) /
              Math.max(1, Math.hypot(prev[0] - other[0], prev[1] - other[1])),
            other[0] - rect.left,
            other[1] - rect.top,
          );
        } else {
          pose.current.x += dx;
          pose.current.y += dy;
          paint();
        }
        points.set(e.pointerId, [e.clientX, e.clientY]);
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onPointerLeave={drop}
      onClickCapture={(e) => {
        if (
          moved.current &&
          e.detail &&
          !(e.target as Element).closest(".toolbar,.reset")
        ) {
          e.stopPropagation();
          moved.current = false;
        }
      }}
    >
      <div className="worldTree" ref={layer}>
        <svg className="lines" width="1" height="1" aria-hidden="true">
          {lines.map((l, i) => (
            <path
              key={i}
              d={l.path}
              strokeDasharray={l.weak ? "5 5" : undefined}
            />
          ))}
        </svg>
        {nodes.map(({ id, x, y, expand }, i) => {
          const p = people.get(id)!,
            photo = g.media.find(
              (m) =>
                m.kind === "portrait" &&
                m.people.includes(id) &&
                attached.includes(m.id),
            );
          return (
            <div key={i + id} className="limb" style={{ left: x, top: y }}>
              {expand && (
                <button
                  type="button"
                  className="ascend"
                  aria-label={"See ancestors of " + p.name}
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
                {photo && <img alt="" src={file(fid, photo.id)} />}
                <strong dir="auto" title={p.name}>
                  {p.name}
                </strong>
                <small dir="auto">
                  {tentative(p) ? "≈ " : ""}
                  {years(p)}
                </small>
              </button>
            </div>
          );
        })}
      </div>
      {focus !== g.root && (
        <button
          type="button"
          className="reset soft"
          onClick={() => onFocus(g.root!)}
        >
          <Undo2 />
          Back to <bdi>{people.get(g.root!)?.name}</bdi>
        </button>
      )}
      <div className="toolbar">
        <button type="button" aria-label="Zoom out" onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button type="button" onClick={fit} aria-label="Recenter tree">
          {Math.round(scale * 100)}%
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <button
          type="button"
          aria-label="Fit tree"
          onClick={() => {
            fit();
            const x = nodes.map((n) => n.x),
              width = Math.max(...x) - Math.min(...x) + 240;
            const w = viewport.current!.clientWidth;
            pose.current.k = Math.min(pose.current.k, w / width);
            pose.current.x =
              w / 2 - (pose.current.k * (Math.max(...x) + Math.min(...x))) / 2;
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
    </section>
  );
}
