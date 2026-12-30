import { formatDecimal } from "@/lib/format";
import { rangeOf } from "./calc/polygon";
import { runningMetres } from "./calc/sheets";
import type { SheetWidth } from "./calc/sheets";
import { PROFILES } from "./catalog";
import { type Plan, slopeCount } from "./plan/plan";
import { countsByPlan, cutsOf, type Estimate, type EstimateRow, type Model, PART_KEYS, PARTS, type Settings, sheetsOf } from "./project";

/** Backend cheklovi: izoh 4000 belgidan oshmaydi */
const NOTE_LIMIT = 4000;
const NBSP = /\u00a0/g;

const amountOf = ({ quantity, unit }: EstimateRow) => `${formatDecimal(quantity, 1)} ${unit}`;
const cutsText = (model: Model, part: (typeof PART_KEYS)[number]) =>
  cutsOf(model.panels[part]).map(({ length, count }) => `${formatDecimal(length)} m × ${count}`).join(", ");

/** "1,15 / 1,07 m": to'liq va ishchi eni */
export const widthText = ({ full, working }: SheetWidth) => `${formatDecimal(full, 3)} / ${formatDecimal(working, 3)} m`;

/** Taxminiy hisobda list qisqaroq chiqadi: buyurtma beradigan odam buni bilsin */
export const PLAN_NOTE = "List uzunligi uy eni bo'yicha, qiyalik va karniz qo'shilmagan";

/** Uy haqida bir qator: tom turi, qiyaligi va yuzasi */
export function describeRoof(plan: Plan, { roof }: Model, { house: { pitch, mansard } }: Settings) {
  const [width, depth] = ([0, 1] as const).map((axis) => {
    const [from, to] = rangeOf(plan.points, axis);
    return formatDecimal(to - from);
  });
  const slopes = slopeCount(plan);
  const kind = `${mansard.enabled ? "mansard" : "oddiy"}${slopes ? `, ${slopes} qiyalikli` : ""}`;
  return `Uy ${width} × ${depth} m, tom ${kind}, ${pitch}°, ${formatDecimal(roof.area, 1)} m²`;
}

/** Backendga boradigan izoh: har qatorda bitta narsa */
function toNote(lines: string[]) {
  const text = lines.join("\n").replace(NBSP, " ");
  return text.length <= NOTE_LIMIT ? text : `${text.slice(0, NOTE_LIMIT - 1)}…`;
}

function linesOf(plan: Plan, model: Model, settings: Settings) {
  const parts = PART_KEYS.filter((part) => model.panels[part].length > 0).map((part) => {
    const { profile, ral } = settings.materials[part];
    const sheets = sheetsOf(model.panels[part]);
    return `${PARTS[part]}: ${PROFILES[profile].name}, eni ${widthText(settings.house.sheets[part])}, ${ral}, ${sheets.length} ta list, ${formatDecimal(runningMetres(sheets), 1)} p. m (${cutsText(model, part)})`;
  });
  return {
    house: [describeRoof(plan, model, settings), `Devor balandligi ${formatDecimal(settings.house.wallHeight)} m, karniz chiqishi ${formatDecimal(settings.house.overhang)} m`],
    sheets: [...parts, ...(countsByPlan(settings.house) ? [PLAN_NOTE] : [])],
  };
}

/** Operator hisob-kitob qiladigan ro'yxat. Listlar kesimi uzun bo'lishi mumkin, shuning uchun oxirida. */
export function describeLead(plan: Plan, model: Model, settings: Settings, { rows }: Estimate) {
  const { house, sheets } = linesOf(plan, model, settings);
  return toNote([...house, ...rows.map((row) => `${row.name}: ${amountOf(row)}`), ...sheets]);
}

/** Zakaz izohi: uy, rang va listlar kesimi. Mahsulotlar zakazning o'z qatorlarida turadi. */
export function describeHouse(plan: Plan, model: Model, settings: Settings) {
  const { house, sheets } = linesOf(plan, model, settings);
  return toNote([...house, ...sheets]);
}

/** "Ro'yxatni nusxalash": birovga yuborish uchun matn */
export function describeOrder(model: Model, { house, materials }: Settings, { rows }: Estimate) {
  const cuts = PART_KEYS.filter((part) => model.panels[part].length > 0)
    .map((part) => `${PARTS[part]} listlari (${PROFILES[materials[part].profile].name}, eni ${widthText(house.sheets[part])}, ${materials[part].ral}): ${cutsText(model, part)}`);
  return [
    "IRONEX, tom hisobi",
    ...rows.map((row) => `${row.name}: ${amountOf(row)}`),
    ...cuts,
    ...(countsByPlan(house) ? [PLAN_NOTE] : []),
  ].join("\n").replace(NBSP, " ");
}

/** So'rov bilan birga saqlanadi: hisobni keyin aynan qayta tiklash mumkin */
export function toContext({ points, gables, shed, arches }: Plan, { house, materials, trims, byTotalLength }: Settings) {
  return { plan: { points, gables, shed, arches }, house, materials, trims, byTotalLength };
}
