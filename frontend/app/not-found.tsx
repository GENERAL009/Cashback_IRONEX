import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <h1 className="mt-6 text-h1 font-bold">Sahifa topilmadi</h1>
      <p className="text-muted">Havola eskirgan yoki noto'g'ri yozilgan.</p>
      <ButtonLink href="/">Bosh sahifaga</ButtonLink>
    </main>
  );
}
