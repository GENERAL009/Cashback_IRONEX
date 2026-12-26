import { ROOF_PATHS } from "@/components/brand/logo";
import { formatDate, formatDecimal, formatNumber } from "@/lib/format";
import { download, pdfFromPages } from "@/lib/pdf";
import { type Point, rangeOf } from "./calc/polygon";
import { wallAt } from "./calc/roof";
import { runningMetres } from "./calc/sheets";
import { colorOf, PROFILES } from "./catalog";
import type { Plan } from "./plan/plan";
import { countsByPlan, cutsOf, type Estimate, type Model, PART_KEYS, PARTS, type Settings, sheetsOf } from "./project";
import { describeRoof } from "./summary";

type Project = { plan: Plan; model: Model; settings: Settings; estimate: Estimate };

/** A4, dyuymiga 150 nuqta. Chop etish uchun fon oq. */
const PAGE = { width: 1240, height: 1754, margin: 90 };
const INK = "#17181b";
const MUTED = "#6a6c73";
const LINE = "#d5d6da";
const GOLD = "#a37f22";
const FONT = '"Inter Variable", sans-serif';

const ROW = 46;
const HEADING = 124;

/** Sahifalarni yuqoridan pastga to'ldiradi. Joy qolmasa yangi sahifa ochadi. */
function createDocument() {
  const pages: HTMLCanvasElement[] = [];
  const right = PAGE.width - PAGE.margin;
  let context: CanvasRenderingContext2D;
  let y = 0;

  function addPage() {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: PAGE.width, height: PAGE.height });
    context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, PAGE.width, PAGE.height);
    pages.push(canvas);
    y = PAGE.margin;
  }
  const reserve = (height: number) => {
    if (y + height > PAGE.height - PAGE.margin) addPage();
  };
  const text = (value: string, x: number, { size = 24, weight = 400, color = INK, align = "left" as CanvasTextAlign } = {}) => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  };
  const rule = (color = LINE, width = 1) => {
    context.fillStyle = color;
    context.fillRect(PAGE.margin, y, right - PAGE.margin, width);
  };

  addPage();
  return {
    right, reserve, text, rule,
    draw: (paint: (context: CanvasRenderingContext2D, y: number) => void) => paint(context, y),
    skip: (height: number) => { y += height; },
    /** Sig'sa, jadval sarlavhasi bilan birga bitta sahifada turadi */
    heading(title: string, rows: number) {
      reserve(Math.min(HEADING + rows * ROW, PAGE.height - 2 * PAGE.margin));
      y += 62;
      text(title, PAGE.margin, { size: 32, weight: 700 });
      y += 22;
      rule(GOLD, 3);
    },
    /** Birinchi ustun chapga, qolganlari o'z chegarasida o'ngga tekislanadi */
    row(cells: string[], edges: number[], style: { weight?: number; color?: string } = {}) {
      reserve(ROW);
      y += 34;
      cells.forEach((cell, index) => text(cell, index ? edges[index - 1] : PAGE.margin, { ...style, align: index ? "right" : "left" }));
      y += 12;
      rule();
    },
    /** Pastki chekkaga sahifa raqami */
    finish() {
      pages.forEach((page, index) => {
        context = page.getContext("2d")!;
        y = PAGE.height - PAGE.margin / 2;
        text(`${index + 1} / ${pages.length}`, right, { size: 20, color: MUTED, align: "right" });
      });
      return pages;
    },
  };
}
type Sheet = ReturnType<typeof createDocument>;

function drawHeader(sheet: Sheet) {
  sheet.draw((context, y) => {
    context.save();
    context.translate(PAGE.margin, y);
    context.scale(1.35, 1.35);
    for (const { d, fill } of ROOF_PATHS) {
      context.fillStyle = fill;
      context.fill(new Path2D(d));
    }
    context.restore();
  });
  sheet.skip(40);
  sheet.text("IRONEX", PAGE.margin + 190, { size: 46, weight: 800 });
  sheet.text(formatDate(new Date().toISOString()), sheet.right, { color: MUTED, align: "right" });
  sheet.skip(34);
}

const PLAN = 560;

/** Reja: devorlar uzunligi santimetrda, tom qirralari ingichka chiziqda */
function drawPlan(sheet: Sheet, { points, gables }: Plan, { roof, walls }: Model) {
  sheet.reserve(PLAN);
  sheet.draw((context, top) => {
    const ranges = ([0, 1] as const).map((axis) => rangeOf(points, axis));
    const scale = PLAN / (Math.max(...ranges.map(([from, to]) => to - from)) * 1.3);
    const at = (point: Point) => point.map((value, axis) => [PAGE.margin, top][axis] + PLAN / 2 + (value - (ranges[axis][0] + ranges[axis][1]) / 2) * scale) as Point;
    const line = (a: Point, b: Point, width: number, color: string) => {
      context.beginPath();
      context.moveTo(...at(a));
      context.lineTo(...at(b));
      Object.assign(context, { lineWidth: width, strokeStyle: color, lineCap: "round" });
      context.stroke();
    };
    for (const { a, b } of roof.edges) line([a[0], a[2]], [b[0], b[2]], 1.5, "#a9abb2");
    walls.forEach(({ outward, length }, index) => {
      const [a, b] = wallAt(points, index);
      line(a, b, gables.includes(index) ? 9 : 5, gables.includes(index) ? GOLD : INK);
      const [x, y] = at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      Object.assign(context, { font: `600 21px ${FONT}`, fillStyle: INK, textBaseline: "middle", textAlign: outward[0] ? (outward[0] > 0 ? "left" : "right") : "center" });
      context.fillText(String(Math.round(length * 100)), x + outward[0] * 14, y + outward[1] * 24);
      context.textBaseline = "alphabetic";
    });
  });
}

function drawFacts(sheet: Sheet, { model, settings: { house, materials } }: Project) {
  const { roof, panels } = model;
  const facts: [string, string][] = [
    ["Tom yuzasi", `${formatDecimal(roof.area, 1)} m²`],
    ["Tom balandligi", `${formatDecimal(roof.height)} m`],
    ["Devor balandligi", `${formatDecimal(house.wallHeight)} m`],
    ["Karniz chiqishi", `${formatDecimal(house.overhang)} m`],
    ["Listning ishchi eni", `${formatDecimal(house.sheet.working)} m`],
    ["Listning to'liq eni", `${formatDecimal(house.sheet.full)} m`],
    ["List uzunligi hisobi", countsByPlan(house) ? "uy eni bo'yicha" : "qiyalik bilan"],
    ...PART_KEYS.filter((part) => panels[part].length > 0).map((part): [string, string] => {
      const { profile, ral } = materials[part];
      return [PARTS[part], `${PROFILES[profile].name}, ${colorOf(ral).ral}`];
    }),
  ];
  const left = PAGE.margin + PLAN + 40;
  sheet.skip(40);
  for (const [label, value] of facts) {
    sheet.text(label, left, { size: 22, color: MUTED });
    sheet.text(value, sheet.right, { size: 22, weight: 600, align: "right" });
    sheet.skip(50);
  }
  sheet.skip(PLAN - 40 - facts.length * 50);
}

function drawEstimate(sheet: Sheet, { rows, total }: Estimate) {
  const edges = [760, 940, sheet.right];
  sheet.heading("Smeta", rows.length + 1);
  sheet.row(["Nomi", "Soni", "Narxi, so'm", "Summa, so'm"], edges, { color: MUTED });
  for (const { name, quantity, unit, price, sum } of rows) {
    sheet.row([name, `${formatDecimal(quantity, 1)} ${unit}`, formatNumber(price), formatNumber(sum)], edges);
  }
  sheet.reserve(120);
  sheet.skip(62);
  sheet.text("Jami, taxminan", PAGE.margin, { size: 30, weight: 600 });
  sheet.text(`${formatNumber(total)} so'm`, sheet.right, { size: 38, weight: 800, align: "right" });
}

function drawCuts(sheet: Sheet, { panels }: Model) {
  for (const part of PART_KEYS.filter((key) => panels[key].length > 0)) {
    const sheets = sheetsOf(panels[part]);
    const cuts = cutsOf(panels[part]);
    const edges = [760, sheet.right];
    sheet.heading(`Profnastil ro'yxati: ${PARTS[part].toLowerCase()}`, cuts.length + 2);
    sheet.row(["List uzunligi", "Soni", "P. m"], edges, { color: MUTED });
    for (const { length, count } of cuts) {
      sheet.row([`${formatDecimal(length)} m`, formatNumber(count), formatDecimal(length * count)], edges);
    }
    sheet.row(["Jami", `${formatNumber(sheets.length)} ta`, formatDecimal(runningMetres(sheets), 1)], edges, { weight: 700 });
  }
}

function drawSlopes(sheet: Sheet, { panels: { roof } }: Model) {
  const edges = [560, 840, sheet.right];
  sheet.heading("Tom qiyaliklari", roof.length + 1);
  sheet.row(["Qiyalik", "Eni", "Bo'yi", "Yonma-yon list"], edges, { color: MUTED });
  roof.forEach(({ width, length, columns }, index) =>
    sheet.row([String(index + 1), `${formatDecimal(width)} m`, `${formatDecimal(length)} m`, formatNumber(columns)], edges));
}

export async function downloadEstimate(project: Project) {
  await Promise.all([400, 600, 700, 800].map((weight) => document.fonts.load(`${weight} 24px ${FONT}`, "O'zbek")));
  const sheet = createDocument();
  drawHeader(sheet);
  sheet.rule(GOLD, 3);
  sheet.skip(52);
  sheet.text(describeRoof(project.plan, project.model, project.settings), PAGE.margin, { size: 26, weight: 600 });
  sheet.skip(24);
  drawPlan(sheet, project.plan, project.model);
  drawFacts(sheet, project);
  drawEstimate(sheet, project.estimate);
  drawCuts(sheet, project.model);
  drawSlopes(sheet, project.model);
  sheet.reserve(80);
  sheet.skip(60);
  sheet.text("Narxlar taxminiy. Zakaz o'lchovdan keyin tasdiqlanadi.", PAGE.margin, { size: 21, color: MUTED });
  download(await pdfFromPages(sheet.finish()), "ironex-tom-hisobi.pdf");
}
