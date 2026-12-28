"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDecimal, formatNumber } from "@/lib/format";
import { runningMetres } from "./calc/sheets";
import { EditorLayout } from "./editor";
import { EstimateCard } from "./panels/estimate-card";
import { sheetsOf } from "./project";
import { RequestModal } from "./request-modal";
import { useEditor } from "./use-editor";

const REQUEST = "Hisoblash uchun ariza yuborish";

/** Saytdagi 3D sahifa. Narx ko'rsatilmaydi: mijoz ariza yuboradi, operator adminkada hisoblaydi. */
export function Configurator() {
  const editor = useEditor();
  const [requesting, setRequesting] = useState(false);
  const { project, ready } = editor;
  const sheets = sheetsOf(project.model.panels.roof);
  const openRequest = () => setRequesting(true);

  return (
    <div className="min-h-dvh pb-24 lg:pb-8">
      <header className="flex h-18 items-center gap-2 border-b border-line px-4 sm:px-6">
        <Link href="/" aria-label="Bosh sahifa" className="-ml-2 grid size-11 place-items-center rounded-md hover:bg-surface hover:text-gold"><ArrowLeft className="size-5.5" /></Link>
        <span className="hidden sm:block"><Logo /></span>
        <h1 className="whitespace-nowrap text-h3 font-semibold sm:ml-auto">3D konfigurator</h1>
        <span className="ml-auto sm:ml-0"><StatusBadge tone="gold" text="Sinov" /></span>
      </header>

      <main className="mx-auto max-w-[90rem] space-y-5 p-4 sm:px-6 sm:py-5">
        <EditorLayout
          editor={editor}
          label="Hisoblash uchun ariza"
          panel={
            <>
              <p aria-live="polite" className="min-w-0">
                <span className="block text-small text-muted">Tomga kerak</span>
                <strong className="figure text-h2 text-gold-light">{formatNumber(sheets.length)}</strong> ta list
                <span className="text-muted">, {formatDecimal(runningMetres(sheets), 1)} p. m</span>
              </p>
              <Button size="lg" className="shrink-0" onClick={openRequest}>{REQUEST}</Button>
            </>
          }
          products={<EstimateCard {...project} onRequest={openRequest} requestLabel={REQUEST} />}
        />
        <p className="text-small text-muted">Hisob taxminiy. Ariza yuborsangiz, operator aniq hisoblab, narxini aytadi.</p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card px-4 py-3 lg:hidden">
        <Button size="lg" block disabled={!ready} onClick={openRequest}>{REQUEST}</Button>
      </div>
      {requesting && <RequestModal {...project} onClose={() => setRequesting(false)} />}
    </div>
  );
}
