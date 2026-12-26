"use client";

import { Phone, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { SkeletonLoader } from "@/components/ui/states";
import { $api } from "@/lib/api/query";
import { CodeLogin } from "./code-login";

/** Asosiy yo'l Telegram bot. Telefon va kod: Telegram boshqa qurilmada bo'lsa yoki bot ulanmagan bo'lsa. */
export function UstaLogin() {
  const { data, isPending } = $api.useQuery("get", "/api/v1/auth/telegram");
  const [withCode, setWithCode] = useState(false);
  const url = data?.url;

  if (isPending) return <SkeletonLoader className="h-52" />;
  return (
    <div className="space-y-4">
      {url && !withCode ? (
        <TelegramLogin url={url} onCode={() => setWithCode(true)} />
      ) : (
        <>
          <CodeLogin />
          {url && <Button variant="ghost" block onClick={() => setWithCode(false)}><Send className="size-4" aria-hidden />Telegram orqali kirish</Button>}
        </>
      )}
      <p className="text-muted">Hali usta emasmisiz? <Link href="/ariza" className="text-gold-light underline underline-offset-4">Ariza qoldiring</Link></p>
    </div>
  );
}

function TelegramLogin({ url, onCode }: { url: string; onCode: () => void }) {
  return (
    <>
      <ButtonLink href={url} target="_blank" size="lg" block><Send className="size-4.5" aria-hidden />Telegram orqali kirish</ButtonLink>
      <p className="text-muted">Telegramda botimiz ochiladi. Raqamingizni yuboring, keyin bot bergan "Kabinetga kirish" tugmasini bosing.</p>
      <p className="text-center text-small text-muted">yoki</p>
      <Button variant="secondary" size="lg" block onClick={onCode}><Phone className="size-4.5" aria-hidden />Telefon raqam va kod bilan</Button>
      <p className="text-small text-muted">Telegram boshqa qurilmangizda bo'lsa, shu yo'l qulay: kod botga keladi.</p>
    </>
  );
}
