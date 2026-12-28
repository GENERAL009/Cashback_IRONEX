import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { formatDecimal, formatNumber } from "@/lib/format";
import { areaOf } from "../calc/polygon";
import { type Cut, type Panel, runningMetres, type SheetWidth } from "../calc/sheets";
import { cutsOf, type Model, type PartKey, PART_KEYS, PARTS, sheetsOf } from "../project";

const CUTS: Column<Cut>[] = [
  { key: "length", header: "List uzunligi", cell: ({ length }) => <span className="num">{formatDecimal(length)} m</span> },
  { key: "count", header: "Soni", align: "right", cell: ({ count }) => <span className="num font-semibold">{formatNumber(count)}</span> },
  { key: "metres", header: "P. m", align: "right", cell: ({ length, count }) => <span className="num">{formatDecimal(length * count)}</span> },
];

type Slope = Panel & { number: number };
const SLOPES: Column<Slope>[] = [
  { key: "number", header: "Qiyalik", cell: ({ number }) => <span className="num">{number}</span> },
  { key: "width", header: "Eni", align: "right", cell: ({ width }) => <span className="num">{formatDecimal(width)} m</span> },
  { key: "length", header: "Bo'yi", align: "right", cell: ({ length }) => <span className="num">{formatDecimal(length)} m</span> },
  { key: "columns", header: "Yonma-yon list", align: "right", cell: ({ columns }) => <span className="num font-semibold">{formatNumber(columns)}</span> },
];

/** Kesish ro'yxati: qaysi uzunlikdagi listdan nechta kerak */
export function CutList({ model: { panels }, sheets }: { model: Model; sheets: Record<PartKey, SheetWidth> }) {
  const parts = PART_KEYS.filter((part) => panels[part].length > 0);
  return (
    <Card title="Profnastil ro'yxati" flush>
      {parts.map((part) => (
        <section key={part} className="border-b border-line pb-3 last:border-0">
          {parts.length > 1 && <h3 className="px-3 pt-4 font-semibold sm:px-5">{PARTS[part]}</h3>}
          <DataTable caption={`${PARTS[part]}: listlar`} columns={CUTS} rows={cutsOf(panels[part])} rowKey={({ length }) => String(length)} pageSize={12} footer={cutsOf(panels[part]).length > 12} />
          <Summary panels={panels[part]} working={sheets[part].working} />
        </section>
      ))}
      <section className="border-t border-line">
        <h3 className="px-3 pt-4 font-semibold sm:px-5">Tom qiyaliklari</h3>
        <DataTable caption="Tom qiyaliklari" columns={SLOPES} rows={panels.roof.map((panel, index) => ({ ...panel, number: index + 1 }))} rowKey={({ number }) => String(number)} pageSize={12} footer={panels.roof.length > 12} />
      </section>
    </Card>
  );
}

function Summary({ panels, working }: { panels: Panel[]; working: number }) {
  const sheets = sheetsOf(panels);
  const metres = runningMetres(sheets);
  const covered = panels.flatMap(({ surface }) => surface.polygons).reduce((sum, polygon) => sum + areaOf(polygon), 0);
  const useful = metres * working;
  return (
    <p className="px-3 pt-3 text-small text-muted sm:px-5">
      Jami {formatNumber(sheets.length)} ta list, {formatDecimal(metres, 1)} p. m. Listlarning foydali yuzasi {formatDecimal(useful, 1)} m²,
      shundan chiqindi {formatNumber(Math.max(0, Math.round((1 - covered / useful) * 100)))}%.
    </p>
  );
}
