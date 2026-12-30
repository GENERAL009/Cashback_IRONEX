"use client";

import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { promptInstall, useCanInstall, useIsInstalled } from "@/lib/install";

/** Shuncha vaqtda javob bo'lmasa, qo'lda o'rnatish yo'li ko'rsatiladi */
const SILENT_MS = 3000;

type Platform = "android" | "iphone";

const LOGO: Record<Platform, string> = {
  android: "M18.4395 5.5586c-.675 1.1664-1.352 2.3318-2.0274 3.498-.0366-.0155-.0742-.0286-.1113-.043-1.8249-.6957-3.484-.8-4.42-.787-1.8551.0185-3.3544.4643-4.2597.8203-.084-.1494-1.7526-3.021-2.0215-3.4864a1.1451 1.1451 0 0 0-.1406-.1914c-.3312-.364-.9054-.4859-1.379-.203-.475.282-.7136.9361-.3886 1.5019 1.9466 3.3696-.0966-.2158 1.9473 3.3593.0172.031-.4946.2642-1.3926 1.0177C2.8987 12.176.452 14.772 0 18.9902h24c-.119-1.1108-.3686-2.099-.7461-3.0683-.7438-1.9118-1.8435-3.2928-2.7402-4.1836a12.1048 12.1048 0 0 0-2.1309-1.6875c.6594-1.122 1.312-2.2559 1.9649-3.3848.2077-.3615.1886-.7956-.0079-1.1191a1.1001 1.1001 0 0 0-.8515-.5332c-.5225-.0536-.9392.3128-1.0488.5449zm-.0391 8.461c.3944.5926.324 1.3306-.1563 1.6503-.4799.3197-1.188.0985-1.582-.4941-.3944-.5927-.324-1.3307.1563-1.6504.4727-.315 1.1812-.1086 1.582.4941zM7.207 13.5273c.4803.3197.5506 1.0577.1563 1.6504-.394.5926-1.1038.8138-1.584.4941-.48-.3197-.5503-1.0577-.1563-1.6504.4008-.6021 1.1087-.8106 1.584-.4941z",
  iphone: "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701",
};

/** Menyu nomlari telefon tilida chiqadi: ko'pchilikda ruscha yoki inglizcha */
const GUIDE: Record<Platform, { title: string; browser: string; steps: ReactNode[] }> = {
  android: {
    title: "Androidga o'rnatish",
    browser: "Chrome",
    steps: [
      <>Chrome ning yuqori o'ng burchagidagi <b>⋮</b> tugmasini bosing.</>,
      <><b>Bosh ekranga qo'shish</b> ni tanlang. Ruscha: <b>Добавить на главный экран</b>, inglizcha: <b>Add to home screen</b>.</>,
      <><b>O'rnatish</b> ni bosing. Ruscha: <b>Установить</b>, inglizcha: <b>Install</b>.</>,
    ],
  },
  iphone: {
    title: "iPhonega o'rnatish",
    browser: "Safari",
    steps: [
      <>Safari da <b>Ulashish</b> tugmasini bosing: strelkali kvadrat. Ko'rinmasa, avval <b>•••</b> ni bosing.</>,
      <>Ro'yxatni pastga suring va <b>На экран „Домой“</b> ni tanlang. Inglizcha: <b>Add to Home Screen</b>.</>,
      <>Yuqoridagi <b>Добавить</b> ni bosing. Inglizcha: <b>Add</b>.</>,
    ],
  },
};

function PlatformLogo({ platform }: { platform: Platform }) {
  return <svg viewBox="0 0 24 24" fill="currentColor" className="size-5 shrink-0" aria-hidden><path d={LOGO[platform]} /></svg>;
}

function Guide({ platform }: { platform: Platform }) {
  const { browser, steps } = GUIDE[platform];
  return (
    <>
      {platform === "android" && <p className="mb-5 text-small text-muted">Chrome da yarim daqiqa kuting: o'rnatish tugmasi shu yerda chiqishi mumkin. Yoki qo'lda o'rnating:</p>}
      <ol className="space-y-4">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-3">
            <span className="num grid size-7 shrink-0 place-items-center rounded-full border border-gold text-small font-bold text-gold-light" aria-hidden>{index + 1}</span>
            <p className="pt-0.5">{step}</p>
          </li>
        ))}
      </ol>
      <p className="mt-5 border-t border-line pt-4 text-small text-muted">
        Sayt Telegram ichida ochilgan bo'lsa, avval uni {browser} da oching.
      </p>
    </>
  );
}

/** Saytni telefonning bosh ekraniga qo'yish. Ilova bo'lib ochilganda ko'rinmaydi. */
export function InstallApp() {
  const installed = useIsInstalled();
  const canInstall = useCanInstall();
  const toast = useToast();
  const [guide, setGuide] = useState<Platform | null>(null);

  if (installed) return null;

  const installOnAndroid = async () => {
    // Ba'zi telefonda Chrome javob bermay qoladi: tugma ishlamagandek ko'rinmasin
    const silent = setTimeout(() => setGuide("android"), SILENT_MS);
    const result = await promptInstall();
    clearTimeout(silent);
    if (result === "accepted") toast("IRONEX bosh ekranga qo'shilmoqda");
    setGuide(result === "unavailable" ? "android" : null);
  };

  return (
    <Card>
      <h2 className="font-semibold">Ilovani telefonga o'rnating</h2>
      <p className="mt-1 text-small text-muted">Kabinet bosh ekrandagi belgidan bir bosishda ochiladi.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={installOnAndroid}><PlatformLogo platform="android" />Android</Button>
        {/* iPhone da sayt o'rnatish oynasini o'zi ocha olmaydi, faqat yo'lini ko'rsatadi */}
        <Button variant="secondary" onClick={() => setGuide("iphone")}><PlatformLogo platform="iphone" />iPhone</Button>
      </div>
      <Modal open={guide !== null} onClose={() => setGuide(null)} title={guide ? GUIDE[guide].title : ""} size="sm">
        {/* Yo'l-yo'riq ochiq turganda Chrome tayyor bo'lsa, qo'lda bajarish kerak emas */}
        {guide === "android" && canInstall
          ? <Button size="lg" block onClick={installOnAndroid}>Bosh ekranga o'rnatish</Button>
          : guide && <Guide platform={guide} />}
      </Modal>
    </Card>
  );
}
