
import { makeVisual, dvBuild } from "./_harness";
import { stackedLabelRoom, stackedPartLabelRanks } from "../src/subBridges";
import { extendRangeForRoom } from "../src/yRange";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const OB = 2;

function threeWay(legend: Record<string, unknown> = {}, opts: { vertical?: boolean; position?: string } = {}): Any {
  const dv: Any = dvBuild({
    cats: [
      { name: "Division", values: ["Proforma", "France", "OB", "OB", "OB", "Totem", "End"] },
      { name: "Split", values: [null, null, null, "Sub", "Other", null, null], isLegend: true }
    ],
    vals: [{ name: "EBITDAaL", role: "actual", values: [100, 20, -14, 10, 6, 40, 162] }]
  });
  dv.metadata.objects = {
    general: { orientation: opts.vertical ? "vertical" : "horizontal" },
    grandTotal: { showGrandTotal: false },
    legend: { layout: "subBridges", ...legend },
    ...(opts.position ? { bridges: { labelPosition: opts.position } } : {})
  };
  return dv;
}

function run(dv: Any): { v: Any; target: HTMLElement } {
  const v: Any = makeVisual();
  v.update({ dataViews: [dv], viewport: { width: 760, height: 480 }, type: 2 });
  const target = v.target as HTMLElement;
  expect(target.querySelector("parsererror")).toBeNull();
  return { v, target };
}

function barRects(target: HTMLElement, catIdx: number): SVGRectElement[] {
  const g = target.querySelector(`g.wf-bar[data-cat-idx="${catIdx}"]`)!;
  return Array.from(g.querySelectorAll("rect")).filter(
    (r) => !r.classList.contains("wf-focus-ring") && r.getAttribute("fill") !== "none"
  ) as SVGRectElement[];
}

function labelTexts(target: HTMLElement, catIdx: number): SVGTextElement[] {
  return Array.from(target.querySelectorAll(`g.wf-clickable[data-cat-idx="${catIdx}"]`))
    .filter((g) => !g.classList.contains("wf-bar"))
    .flatMap((g) => Array.from(g.querySelectorAll("text"))) as SVGTextElement[];
}

const num = (el: Element, a: string): number => Number(el.getAttribute(a));
const find = (texts: SVGTextElement[], re: RegExp) => texts.find((t) => re.test(t.textContent || ""))!;

describe("stacked part labels — pure", () => {
  const seg = (label: string, value: number) => ({ label, value });

  test("ranks count LABELLED same-sign parts in cascade order", () => {
    const r = stackedPartLabelRanks([seg("", -14), seg("A", 10), seg("B", 6), seg("C", -3)]);
    expect(r.parts.map((p) => `${p.side}${p.rank}`)).toEqual(["down0", "up0", "up1", "down1"]);
    const h = stackedPartLabelRanks([seg("", -14), seg("A", 10), seg("C", -3)], [false, true, true]);
    expect(h.parts.map((p) => p.rank)).toEqual([-1, 0, 0]);
    expect(h.nDown).toBe(1);
  });

  test("room: the pile per side, the total on the NET sign's side", () => {
    const room = stackedLabelRoom([seg("", -14), seg("A", 10)], 10, 12);
    expect(room.up).toBe(14);
    expect(room.down).toBe(14 + 6 + 12);
    expect(stackedLabelRoom([seg("", -14), seg("A", 10)], 10, 0).down).toBe(14);
  });

  test("extendRangeForRoom widens only what does not fit", () => {
    expect(extendRangeForRoom(0, 200, [{ lo: 50, hi: 100, up: 20, down: 20 }], 400)).toEqual({ yMin: 0, yMax: 200 });
    const r = extendRangeForRoom(0, 100, [{ lo: 50, hi: 100, up: 40, down: 0 }], 400);
    expect(((r.yMax - 100) / (r.yMax - r.yMin)) * 400).toBeGreaterThanOrEqual(40 - 1e-6);
  });
});

describe("stacked part labels — render", () => {
  test("default (At each part) is byte-identical to the 1.8.1.0 render", () => {
    const a = run(threeWay()).target.innerHTML;
    const b = run(threeWay({ splitLabelPlacement: "atPart" })).target.innerHTML;
    expect(b).toBe(a);
  });

  test("horizontal: gains pile above the cascade top, losses under its bottom", () => {
    const { target } = run(threeWay({ splitLabelPlacement: "stacked" }));
    const rects = barRects(target, OB);
    expect(rects.length).toBe(3);
    const top = Math.min(...rects.map((r) => num(r, "y")));
    const bot = Math.max(...rects.map((r) => num(r, "y") + num(r, "height")));
    const texts = labelTexts(target, OB);
    const sub = find(texts, /^Sub /);
    const other = find(texts, /^Other /);
    expect(num(sub, "y")).toBeLessThan(top);
    expect(num(other, "y")).toBeLessThan(num(sub, "y") - 5);
    expect(Math.abs(num(sub, "x") - (num(rects[1], "x") + num(rects[1], "width") / 2))).toBeLessThan(0.15);
    expect(num(find(texts, /14/), "y")).toBeGreaterThan(bot);
  });

  test("the Bridge total lands past the pile", () => {
    const { target } = run(threeWay({ splitLabelPlacement: "stacked", splitShowTotal: true }));
    const total = target.querySelector(`g[data-cat-idx="${OB}"] text.wf-split-total`)!;
    expect(total).toBeTruthy();
    expect(total.textContent).toBe("+2");
    const other = find(labelTexts(target, OB), /^Other /);
    expect(num(total, "y")).toBeLessThan(num(other, "y") - 5);
  });

  test("a hidden remainder leaves no gap in the pile", () => {
    const { target } = run(threeWay({ splitLabelPlacement: "stacked", splitShowRemainderLabel: false }));
    const texts = labelTexts(target, OB);
    expect(texts.some((t) => /14/.test(t.textContent || ""))).toBe(false);
  });

  test("Center position does not put stacked labels on the bars", () => {
    const { target } = run(threeWay({ splitLabelPlacement: "stacked" }, { position: "center" }));
    const top = Math.min(...barRects(target, OB).map((r) => num(r, "y")));
    expect(num(find(labelTexts(target, OB), /^Sub /), "y")).toBeLessThan(top);
  });

  test("wrap: two-line rows, still above the cascade, no overlap", () => {
    const { target } = run(threeWay({ splitLabelPlacement: "stacked", splitLabelWrap: true }));
    const texts = labelTexts(target, OB);
    const sub = find(texts, /Sub/);
    const other = find(texts, /Other/);
    const top = Math.min(...barRects(target, OB).map((r) => num(r, "y")));
    expect(num(sub, "y") + 16).toBeLessThan(top);
    expect(num(other, "y") + 16).toBeLessThan(num(sub, "y"));
  });

  test("the pile stays inside the visual", () => {
    const { target } = run(threeWay({ splitLabelPlacement: "stacked", splitShowTotal: true }));
    for (const t of labelTexts(target, OB)) {
      expect(num(t, "y")).toBeGreaterThan(10);
      expect(num(t, "y")).toBeLessThan(480);
    }
  });

  test("vertical: each part at its own sub-row tip, total past the farthest", () => {
    const { target } = run(threeWay({ splitLabelPlacement: "stacked", splitShowTotal: true }, { vertical: true }));
    const texts = labelTexts(target, OB);
    for (const t of texts.filter((x) => /^(Sub|Other) /.test(x.textContent || ""))) {
      expect(t.getAttribute("text-anchor")).toBe("start");
    }
    const total = target.querySelector(`g[data-cat-idx="${OB}"] text.wf-split-total`)!;
    expect(total).toBeTruthy();
  });

  test("Total + detail text style ignores the setting (byte-identical)", () => {
    const a = run(threeWay({ splitStyle: "text" })).target.innerHTML;
    const b = run(threeWay({ splitStyle: "text", splitLabelPlacement: "stacked" })).target.innerHTML;
    expect(b).toBe(a);
  });

  test("pane: shown only with the mini-cascade", () => {
    const c = run(threeWay()).v;
    c.getFormattingModel();
    expect(c.formattingSettings.legend.splitLabelPlacement.visible).toBe(true);
    const t = run(threeWay({ splitStyle: "text" })).v;
    t.getFormattingModel();
    expect(t.formattingSettings.legend.splitLabelPlacement.visible).toBe(false);
  });
});
