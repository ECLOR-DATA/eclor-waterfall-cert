
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { makeVisual, dvBuild } from "./_harness";

const ENABLED = process.env.RENDER_SCREENS === "1";
const d = ENABLED ? describe : describe.skip;
const OUT_DIR = resolve(__dirname, "..", "docs", "screens", "feat-1.8.2");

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
  v.update({ dataViews: [dv], viewport: { width: 960, height: 520 }, type: 2 });
  const target = v.target as HTMLElement;
  expect(target.querySelector("parsererror")).toBeNull();
  const svgStr = target.querySelector("svg")!.outerHTML.replace("<style>", "<style>.wf-focus-ring{opacity:0}");
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(resolve(OUT_DIR, `${name}.svg`), svgStr);
  if (Resvg) writeFileSync(resolve(OUT_DIR, `${name}.png`), new Resvg(svgStr, { background: "#ffffff" }).render().asPng());
}

function dv(placement: string, opts: { vertical?: boolean; wrap?: boolean; total?: boolean } = {}): Any {
  const out: Any = dvBuild({
    cats: [
      { name: "Division", values: ["Proforma", "France", "Div D", "Div D", "Div D", "Div D", "Div E", "Div E", "Totem", "End"] },
      { name: "Split", values: [null, null, null, "Cyber", "Cloud", "IoT", null, "Sub", null, null], isLegend: true }
    ],
    vals: [{ name: "EBITDAaL", role: "actual", values: [100, 20, -14, 10, 6, -3, 12, -5, 40, 166] }]
  });
  out.metadata.objects = {
    general: { orientation: opts.vertical ? "vertical" : "horizontal" },
    grandTotal: { showGrandTotal: false },
    legend: {
      layout: "subBridges",
      splitLabelPlacement: placement,
      ...(opts.wrap ? { splitLabelWrap: true } : {}),
      ...(opts.total ? { splitShowTotal: true } : {})
    }
  };
  return out;
}

d("1.8.2.0 renders — stacked part labels", () => {
  test("horizontal", () => {
    render("h-at-part", dv("atPart", { total: true }));
    render("h-stacked", dv("stacked", { total: true }));
    render("h-stacked-wrap", dv("stacked", { wrap: true, total: true }));
  });
  test("vertical", () => {
    render("v-at-part", dv("atPart", { vertical: true, total: true }));
    render("v-stacked", dv("stacked", { vertical: true, total: true }));
  });
});
