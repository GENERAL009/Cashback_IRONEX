"use client";

import { Link2Off, LoaderCircle, Send, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { api, isSignedOut, unwrap } from "@/lib/api/client";
import { $api } from "@/lib/api/query";
import { homeFor, useSession, useSignIn } from "@/lib/api/session";
import { formatPhone } from "@/lib/format";
import { errorText } from "@/lib/use-action";
import { useAttempt } from "./use-attempt";

/** Bir martalik token manzilning # qismida keladi. O'qilgach manzildan o'chiriladi. undefined: hali o'qilmagan, "": yo'q. */
function useLinkToken() {
  const [token, setToken] = useState<string>();
  useEffect(() => {
    const found = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);
    // Ishlab chiqish rejimida effekt ikki marta chaqiriladi, ikkinchisida manzil allaqachon bo'sh
    setToken((known) => known ?? found);
  }, []);
  return token;
}

/** Botdagi "Kabinetga kirish" tugmasi ochadigan sahifa */
export function TelegramReturn() {
  const token = useLinkToken();
  const { user, error, retry } = useSession();
  const { attempt, failure } = useAttempt();
  const [started, setStarted] = useState(false);
  const signIn = useSignIn();
  const router = useRouter();

  function enter(link: string) {
    setStarted(true);
    return attempt(async () => {
      const me = await unwrap(api.POST("/api/v1/auth/telegram/verify", { body: { token: link } }));
      signIn(me);
      router.replace(homeFor(me));
    });
  }

  const isGuest = isSignedOut(error);
  useEffect(() => {
    if (token && isGuest && !started) enter(token);
  }, [token, isGuest, started]);

  if (token === "" || failure?.code === "invalid_link") return <InvalidLink />;
  if (token && failure) return <ErrorState title="Kirib bo'lmadi" text={failure.text} onRetry={() => enter(token)} />;
  if (error && !isGuest) return <ErrorState title="Kirib bo'lmadi" text={errorText(error)} onRetry={() => retry()} />;
  // Havolani birov yuborgan bo'lishi mumkin: ochiq kabinet so'ramasdan almashtirilmaydi
  if (user && token && !started) {
    return (
      <EmptyState
        icon={UserRound}
        title={`Bu brauzerda ${user.full_name || formatPhone(user.phone)} kirgan`}
        text="Telegramdan ochgan havolangiz bilan kirilsinmi? Havolani botdan o'zingiz olgan bo'lsangizgina davom eting."
        action={
          <div className="flex flex-col gap-3">
            <Button size="lg" onClick={() => enter(token)}>Ha, havola bilan kirish</Button>
            <ButtonLink href={homeFor(user)} replace variant="secondary" size="lg">Yo'q, shu yerda qolish</ButtonLink>
          </div>
        }
      />
    );
  }
  return (
    <div role="status" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <LoaderCircle className="size-8 animate-spin text-gold" aria-hidden />
      <p className="text-h3 font-semibold">Kabinetingiz ochilmoqda</p>
    </div>
  );
}

function InvalidLink() {
  const { data } = $api.useQuery("get", "/api/v1/auth/telegram");
  return (
    <EmptyState
      icon={Link2Off}
      title="Havola ishlamaydi"
      text="Havola 5 daqiqa va faqat bir marta ishlaydi. Botda /kirish ni bosing, yangi havola keladi."
      action={
        <div className="flex flex-col gap-3">
          {data?.url && <ButtonLink href={data.url} size="lg"><Send className="size-4.5" aria-hidden />Botni ochish</ButtonLink>}
          <ButtonLink href="/kirish" variant="secondary" size="lg">Boshqa yo'l bilan kirish</ButtonLink>
        </div>
      }
    />
  );
}
