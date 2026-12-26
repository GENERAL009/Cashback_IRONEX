"use client";

import { ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CODE_LENGTH, CodeInput } from "@/components/ui/code-input";
import { PageHeader } from "@/components/ui/page-header";
import { api, unwrap } from "@/lib/api/client";
import { useSession } from "@/lib/api/session";
import { useAction } from "@/lib/use-action";
import { PasswordForm } from "./password-form";

function TotpSetup() {
  const [setup, setSetup] = useState<{ secret: string; otpauth_url: string } | null>(null);
  const [code, setCode] = useState("");
  const { run, pending } = useAction();

  if (!setup) {
    return (
      <>
        <p className="mb-4 text-muted">Parol o'g'irlansa ham, begona odam kira olmaydi: har kirishda telefoningizdagi ilova (Google Authenticator yoki shunga o'xshash) bergan 6 xonali kod ham so'raladi.</p>
        <Button loading={pending} onClick={() => run(async () => setSetup(await unwrap(api.POST("/api/v1/auth/totp/setup"))))}>Ulash</Button>
      </>
    );
  }
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => api.POST("/api/v1/auth/totp/confirm", { body: { code } }), "Ikkinchi kod yoqildi");
      }}
    >
      <p className="text-muted">Ilovada QR kodni skanerlang va u ko'rsatgan 6 xonali kodni yozing.</p>
      <div className="w-fit rounded-lg bg-ink p-3.5"><QRCodeSVG value={setup.otpauth_url} size={176} bgColor="#f5f5f2" fgColor="#0b0a0c" title="Autentifikator uchun QR kod" /></div>
      <p className="text-small text-muted">Skaner ishlamasa, kalitni qo'lda kiriting: <strong className="num break-all text-ink">{setup.secret}</strong></p>
      <CodeInput label="Ilovadagi kod" value={code} onChange={setCode} />
      <Button type="submit" loading={pending} disabled={code.length < CODE_LENGTH}>Tasdiqlash</Button>
    </form>
  );
}

export function Security() {
  const { user } = useSession();
  // Parol almashgach, forma bo'shab qoladi
  const [changes, setChanges] = useState(0);
  return (
    <>
      <PageHeader title="Xavfsizlik" subtitle="Sizning parolingiz va kirish kodingiz" />
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <Card title="Ikkinchi kod">
          {user?.totp_enabled
            ? <p className="flex gap-3"><ShieldCheck className="size-6 shrink-0 text-success" aria-hidden /><span>Yoqilgan. Kirishda ilovadagi kod so'raladi.<span className="block text-muted">Telefoningiz almashsa, adminga ayting: u kodni o'chiradi va siz qaytadan ulaysiz.</span></span></p>
            : <TotpSetup />}
        </Card>
        <Card title="Parolni almashtirish"><PasswordForm key={changes} onDone={() => setChanges(changes + 1)} /></Card>
      </div>
    </>
  );
}
