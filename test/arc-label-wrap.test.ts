
import { makeVisual, dvBuild } from "./_harness";
import { ArcTextOptions, arcBlockHeight, arcLabelLines, arcLineBaselines, isPlainArcLabel } from "../src/arcBubble";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const OPTS: ArcTextOptions = {
  layout: "inline",
  order: "value",
  pctParens: false,
  prefix: "",
  caption: "",
  captionPosition: "above",
  fontSize: 12,
  pctFontSize: 12,
  pctItalic: false,
  captionFontSize: 12
};
const texts = (lines: ReturnType<typeof arcLabelLines>): string[] =>
  lines.map((l) => l.segments.map((s) => s.text).join(""));

describe("arc label plan — line breaks", () => {
  test("a newline in a text measure splits the label (LF, CRLF, CR)", () => {
    expect(texts(arcLabelLines({ text: "▲ +3.8 %\nvs M-1" }, OPTS))).toEqual(["▲ +3.8 %", "vs M-1"]);
    expect(texts(arcLabelLines({ text: "a\r\nb\rc" }, OPTS))).toEqual(["a", "b", "c"]);
  });

  test("a typed \n in Prefix / Caption breaks too", () => {
    const lines = arcLabelLines({ value: "+100", pct: "+5%" }, { ...OPTS, prefix: "Δ M-1\n", caption: "vs\nN-1" });
    expect(texts(lines)).toEqual(["vs", "N-1", "Δ M-1", "+100 | +5%"]);
    expect(lines[0].caption).toBe(true);
    expect(lines[1].caption).toBe(true);
  });

  test("leading / trailing breaks leave no empty line; inner blank lines stay", () => {
    expect(texts(arcLabelLines({ text: "\nA\n\nB\n" }, OPTS))).toEqual(["A", "", "B"]);
  });

  test("styles survive the split (percentage keeps its size / italic)", () => {
    const lines = arcLabelLines({ value: "+100\n", pct: "+5%" }, { ...OPTS, pctItalic: true, pctFontSize: 9 });
    expect(texts(lines)).toEqual(["+100", " | +5%"]);
    expect(lines[1].segments.some((s) => s.italic && s.size === 9)).toBe(true);
  });
});

describe("arc label plan — wrap width", () => {
  test("off by default: a long text stays one plain line", () => {
    const lines = arcLabelLines({ text: "Croissance portée par le segment Entreprise" }, OPTS);
    expect(lines).toHaveLength(1);
    expect(isPlainArcLabel(lines, 12)).toBe(true);
  });

  test("words wrap greedily under the width; no line is wider than it", () => {
    const lines = arcLabelLines(
      { text: "Croissance portée par le segment Entreprise" },
      { ...OPTS, wrapWidth: 100, charWRatio: 0.5 }
    );
    expect(texts(lines)).toEqual(["Croissance", "portée par le", "segment", "Entreprise"]);
    for (const t of texts(lines)) expect(t.length * 12 * 0.5).toBeLessThanOrEqual(100 + 1e-9);
  });

  test("a single word wider than the width stays whole", () => {
    expect(texts(arcLabelLines({ text: "Anticonstitutionnellement ok" }, { ...OPTS, wrapWidth: 30 }))).toEqual([
      "Anticonstitutionnellement",
      "ok"
    ]);
  });

  test("an inline « value | pct » that fits is untouched", () => {
    const lines = arcLabelLines({ value: "+100", pct: "+5%" }, { ...OPTS, wrapWidth: 300 });
    expect(texts(lines)).toEqual(["+100 | +5%"]);
  });
});

describe("arc label plan — line spacing", () => {
  const two = { ...OPTS, layout: "stack" as const };
  test("default 2 px = the historical band, no leading stored", () => {
    const lines = arcLabelLines({ value: "+100", pct: "+5%" }, { ...two, lineSpacing: 2 });
    expect(lines.every((l) => l.leading === undefined)).toBe(true);
    expect(arcBlockHeight(lines)).toBe(2 * (12 + 2));
  });

  test("a larger spacing grows the block and spreads the baselines", () => {
    const base = arcLabelLines({ value: "+100", pct: "+5%" }, two);
    const wide = arcLabelLines({ value: "+100", pct: "+5%" }, { ...two, lineSpacing: 10 });
    expect(arcBlockHeight(wide)).toBe(2 * (12 + 10));
    const gap = (ls: typeof base) => {
      const b = arcLineBaselines(ls);
      return b[1] - b[0];
    };
    expect(gap(wide) - gap(base)).toBeCloseTo(8, 6);
  });
});


function arcDv(arc: Record<string, unknown>): Any {
  const dv: Any = dvBuild({
    cats: [
      {
        name: "Cat",
        values: ["A", "B", "C"],
        objects: [{ pillars: { isPillar: true } }, { pillars: { isPillar: true } }, { pillars: { isPillar: true } }]
      }
    ],
    vals: [{ name: "Sales", role: "actual", values: [100, 200, 150] }]
  });
  dv.metadata.objects = { grandTotal: { showGrandTotal: false }, variationArc: { show: true, ...arc } };
  return dv;
}

function render(dv: Any): HTMLElement {
  const v: Any = makeVisual();
  v.update({ dataViews: [dv], viewport: { width: 700, height: 440 }, type: 2 });
  const target = v.target as HTMLElement;
  expect(target.querySelector("parsererror")).toBeNull();
  return target;
}

const multiLine = (t: HTMLElement): Element[] =>
  Array.from(t.querySelectorAll("text")).filter((x) => x.querySelectorAll("tspan").length >= 2);

function lineGap(text: Element): number {
  const s = Array.from(text.querySelectorAll("tspan"));
  const y0 = s[0].getAttribute("y");
  if (y0 !== null && s[1].getAttribute("y") !== null) return Number(s[1].getAttribute("y")) - Number(y0);
  return Number(s[1].getAttribute("dy"));
}

describe("render — arc label line breaks / spacing / wrap", () => {
  test("defaults render byte-identical to explicit 2 px / 0", () => {
    const a = render(arcDv({})).innerHTML;
    const b = render(arcDv({ labelLineSpacing: 2, labelWrapWidth: 0 })).innerHTML;
    expect(b).toBe(a);
  });

  test("a typed \n in Caption draws two lines", () => {
    const t = render(arcDv({ caption: "vs\nN-1" }));
    const m = multiLine(t);
    expect(m.length).toBeGreaterThan(0);
    expect(Array.from(m[0].querySelectorAll("tspan")).map((s) => s.textContent).slice(0, 2)).toEqual(["vs", "N-1"]);
  });

  test("line spacing widens the gap between the label's lines", () => {
    const g2 = lineGap(multiLine(render(arcDv({ labelLayout: "stack" })))[0]);
    const g12 = lineGap(multiLine(render(arcDv({ labelLayout: "stack", labelLineSpacing: 12 })))[0]);
    expect(g12 - g2).toBeCloseTo(10, 0);
  });

  test("the label background grows with the line spacing (Desktop finding, 1.8.3.0)", () => {
    const bgH = (arc: Record<string, unknown>): number => {
      const t = render(arcDv({ labelLayout: "stack", labelBgShow: true, labelBgColor: { solid: { color: "#091612" } }, ...arc }));
      const r = Array.from(t.querySelectorAll("rect")).find((x) => x.getAttribute("fill") === "#091612");
      expect(r).toBeTruthy();
      return Number(r!.getAttribute("height"));
    };
    expect(bgH({ labelLineSpacing: 12 }) - bgH({})).toBeCloseTo(10, 0);
  });

  test("wrap width breaks a long prefix onto several lines", () => {
    const t = render(arcDv({ labelPrefix: "Variation totale sur la période ", labelWrapWidth: 80 }));
    expect(multiLine(t).length).toBeGreaterThan(0);
  });
});
