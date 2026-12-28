import { formatDecimal, formatNumber } from "@/lib/format";
import { rangeOf } from "./calc/polygon";
import { runningMetres } from "./calc/sheets";
import type { SheetWidth } from "./calc/sheets";
import { PROFILES } from "./catalog";
import { type Plan, slopeCount } from "./plan/plan";
import { countsByPlan, cutsOf, type Estimate, type EstimateRow, type Model, PART_KEYS, PARTS, type Settings, sheetsOf } from "./project";
import { trimName } from "./trims";

/** Backend cheklovi: izoh 1000 belgidan oshmaydi */
const NOTE_LIMIT = 1000;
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

/** Operator mijoz kartasida ko'radigan izoh */
export function describeLead(plan: Plan, model: Model, settings: Settings, { trims, total }: Estimate) {
  const parts = PART_KEYS.filter((part) => model.panels[part].length > 0).map((part) => {
    const { profile, ral } = settings.materials[part];
    const sheets = sheetsOf(model.panels[part]);
    return `${PARTS[part]}: ${PROFILES[profile].name}, eni ${widthText(settings.house.sheets[part])}, ${ral}, ${sheets.length} ta list, ${formatDecimal(runningMetres(sheets), 1)} p. m (${cutsText(model, part)})`;
  });
  const needed = trims.filter(({ count }) => count > 0);
  const lines = [
    describeRoof(plan, model, settings),
    ...parts,
    ...(countsByPlan(settings.house) ? [PLAN_NOTE] : []),
    ...(needed.length ? [`Detallar: ${needed.map(({ chosen, count }) => `${trimName(chosen)} ${count} dona`).join(", ")}`] : []),
    `Taxminan ${formatNumber(total)} so'm`,
  ];
  const text = `${lines.join(". ")}.`.replace(NBSP, " ");
  return text.length <= NOTE_LIMIT ? text : `${text.slice(0, NOTE_LIMIT - 1)}…`;
}

/** "Buyurtmani nusxalash": birovga yuborish uchun matn */
export function describeOrder(model: Model, { house, materials }: Settings, { rows, total }: Estimate) {
  const cuts = PART_KEYS.filter((part) => model.panels[part].length > 0)
    .map((part) => `${PARTS[part]} listlari (${PROFILES[materials[part].profile].name}, eni ${widthText(house.sheets[part])}, ${materials[part].ral}): ${cutsText(model, part)}`);
  return [
    "IRONEX, tom hisobi",
    ...rows.map((row) => `${row.name}: ${amountOf(row)}, ${formatNumber(row.sum)} so'm`),
    ...cuts,
    ...(countsByPlan(house) ? [PLAN_NOTE] : []),
    `Jami, taxminan: ${formatNumber(total)} so'm`,
  ].join("\n").replace(NBSP, " ");
}

/** So'rov bilan birga saqlanadi: hisobni keyin aynan qayta tiklash mumkin */
export function toContext({ points, gables, shed }: Plan, { house, materials, trims, byTotalLength }: Settings, { total }: Estimate) {
  return { plan: { points, gables, shed }, house, materials, trims, byTotalLength, total };
}
