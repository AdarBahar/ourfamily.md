import { test } from "node:test";
import assert from "node:assert/strict";
import { layout } from "../web/tree.tsx";
import { sample } from "../web/sample.ts";

for (const phone of [true, false]) {
  test(
    "keeps grandparent pairs on one row without overlaps on " +
      (phone ? "mobile" : "desktop"),
    () => {
      const { nodes, lines } = layout(sample, "rosa", phone);
      const rows = new Map<number, typeof nodes>();
      for (const n of nodes) rows.set(n.y, [...(rows.get(n.y) || []), n]);
      assert.deepEqual(
        [...rows.keys()].sort((a, b) => a - b).map((y) => rows.get(y)!.length),
        [4, 2, 2, 2],
      );
      for (const [y, row] of rows) {
        const xs = row.map((n) => n.x).sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++)
          assert(xs[i] - xs[i - 1] >= (phone && y === -368 ? 100 : 198));
      }
      assert(lines.some((l) => l.weak));
    },
  );
}

import { fanLayout, fanBounds } from "../web/fan.tsx";

test("fan follows only parents, keeps uncertain links, and frames a single branch", () => {
  const { sectors, depth } = fanLayout(sample, "rosa");
  assert.equal(depth, 2);
  assert.equal(sectors.length, 7);
  assert.deepEqual(
    sectors.filter((s) => s.uncertain).map((s) => s.person.id),
    ["aldo"],
  );
  assert.equal(
    new Set(sectors.filter((s) => s.depth === 2).map((s) => s.color)).size,
    4,
  );
  const left = fanBounds(sectors, "/0/");
  assert.equal(left.right, 0);
  assert(left.left < 0);
  assert.equal(fanLayout(sample, "luca").sectors.length, 1);
});

test("shared ancestors get separate slots, and a loop cannot repeat an identity on one path", () => {
  const link = { ...sample.relationships[0], from: "luca", to: "ada" };
  const graph = {
    ...sample,
    relationships: [
      ...sample.relationships,
      link,
      { ...link, from: "rosa", to: "luca" },
    ],
  };
  const { sectors } = fanLayout(graph, "rosa");
  assert.equal(sectors.filter((s) => s.person.id === "luca").length, 2);
  assert.equal(sectors.filter((s) => s.person.id === "rosa").length, 1);
  assert.equal(new Set(sectors.map((s) => s.path)).size, sectors.length);
});

import { branchPreview } from "../web/fan.tsx";
test("mobile preview follows real branches and preserves uncertain relationships", () => {
  const graph = {
    ...sample,
    people: [...sample.people, { id: "older", name: "Older relative" }],
    relationships: [
      ...sample.relationships,
      {
        id: "new-parent",
        kind: "parent" as const,
        from: "older",
        to: "aldo",
        status: "possible" as const,
      },
    ],
  };
  const fan = fanLayout(graph, "rosa", true);
  const preview = branchPreview(fan)!;
  const grandparent = fan.sectors.find((s) => s.person.id === "aldo")!;
  assert.equal(preview.arcs.length, 1);
  assert.equal(preview.arcs[0].branch, grandparent.path);
  assert.equal(preview.arcs[0].uncertain, true);
  assert.equal(branchPreview(fanLayout(graph, "rosa")), null);
  assert.equal(branchPreview(fanLayout(sample, "rosa", true)), null);
  const bounds = fanBounds(fan.sectors, grandparent.path);
  assert(bounds.right > bounds.left && bounds.bottom > bounds.top);
  assert.deepEqual(
    fan.sectors.map((s) => s.person.id),
    fanLayout(graph, "rosa").sectors.map((s) => s.person.id),
  );
});
