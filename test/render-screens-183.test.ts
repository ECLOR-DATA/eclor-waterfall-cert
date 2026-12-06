
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { makeVisual, dvBuild } from "./_harness";

const ENABLED = process.env.RENDER_SCREENS === "1";
const d = ENABLED ? describe : describe.skip;
const OUT_DIR = resolve(__dirname, "..", "docs", "screens", "feat-1.8.3");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let Resvg: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Resvg = require("@resvg/resvg-js").Resvg;
} catch {
  /* PNG step skipped */
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function render(name: string, dv: Any): void {
  const v: Any = makeVisual();
  v.update({ dataViews: [dv], viewport: { width: 760, height: 480 }, type: 2 });
  const target = v.target as HTMLElement;
  expect(target.querySelector("parsererror")).toBeNull();
  const svgStr = target.querySelector("svg")!.outerHTML.replace("<style>", "<style>.wf-focus-ring{opacity:0}");
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(resolve(OUT_DIR, `${name}.svg`), svgStr);
  if (Resvg) writeFileSync(resolve(OUT_DIR, `${name}.png`), new Resvg(svgStr, { background: "#ffffff" }).render().asPng());
}

function dv(arc: Record<string, unknown>, vertical = false): Any {
  const out: Any = dvBuild({
    cats: [
      {
        name: "Year",
        values: ["2023", "2024", "2025"],
        objects: [{ pillars: { isPillar: true } }, { pillars: { isPillar: true } }, { pillars: { isPillar: true } }]
      }
    ],
    vals: [{ name: "Sales", role: "actual", values: [100, 180, 150] }]
  });
  out.metadata.objects = {
    general: { orientation: vertical ? "vertical" : "horizontal" },
    grandTotal: { showGrandTotal: false },
    variationArc: { show: true, ...arc }
  };
  return out;
}

d("render screens 1.8.3.0 — arc label breaks / wrap / spacing", () => {
  test("default (one line)", () => render("h-default", dv({})));
  test("caption with a typed \n", () => render("h-caption-break", dv({ caption: "Variation totale\nvs année précédente" })));
  test("two lines, spacing 2 vs 10", () => {
    render("h-stack-sp2", dv({ labelLayout: "stack" }));
    render("h-stack-sp10", dv({ labelLayout: "stack", labelLineSpacing: 10 }));
  });
  test("wrap width 70 on a long prefix", () =>
    render("h-wrap70", dv({ labelPrefix: "Variation totale sur la période ", labelWrapWidth: 70 })));
  test("bubble + caption break + spacing 6", () =>
    render("h-bubble-break", dv({ labelStyle: "bubble", caption: "Total\nvs N-1", labelLineSpacing: 6 })));
  test("vertical bubble + wrap", () =>
    render("v-bubble-wrap", dv({ labelStyle: "bubble", labelPrefix: "Variation totale ", labelWrapWidth: 70 }, true)));
});
