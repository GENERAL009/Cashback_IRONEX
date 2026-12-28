import { Gift, Handshake, Phone, UserRoundPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { LevelPlate } from "@/components/brand/level";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { HeroPicture } from "@/features/landing/hero-picture";
import { LandingMenu } from "@/features/landing/landing-menu";
import { getPublicLevels } from "@/lib/api/public";
import { formatNumber } from "@/lib/format";

/** Bosqichlar adminkada o'zgarsa, sahifa 5 daqiqada yangilanadi */
export const revalidate = 300;

const STEPS = [
  { icon: UserRoundPlus, title: "Ro'yxatdan o'ting", text: "Arizani to'ldiring. Operator uni tekshirib, kabinetingizni ochadi." },
  { icon: Handshake, title: "Mijoz olib keling", text: "Profnastil, metall rezka, gibka yoki stellaj kerak bo'lgan mijozni IRONEX ga olib keling." },
  { icon: Gift, title: "Coin va sovg'a oling", text: "IRONEX hisobingizga coin yozadi. Uni kabinetingizda sovg'aga almashtirasiz." },
];

export default async function LandingPage() {
  const levels = await getPublicLevels();
  return (
    <>
      <section className="relative isolate flex min-h-[min(46rem,100dvh)] flex-col overflow-hidden lg:min-h-[44rem]">
        <HeroPicture className="absolute inset-x-0 top-0 -z-20 h-[33rem] w-full object-cover object-[52%_60%] md:h-full md:object-[60%_55%]" />
        <div className="absolute inset-x-0 top-0 -z-10 h-[33rem] bg-linear-to-t from-black from-8% via-black/35 via-45% to-black/45 md:h-full md:bg-linear-to-r md:from-black md:from-12% md:via-black/65 md:via-42% md:to-transparent md:to-72%" />
        <div className="absolute inset-x-0 bottom-0 -z-10 hidden h-32 bg-linear-to-t from-black to-transparent md:block" />

        <header className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo withProduct />
          <LandingMenu />
        </header>

        <div className="mx-auto mt-auto w-full max-w-6xl px-4 pb-10 sm:px-6 md:my-auto md:pb-16">
          <div className="max-w-xl">
            <h1 className="text-[2.35rem] font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.6rem]">
              Mijoz olib keling, cashback oling
            </h1>
            <p className="mt-4 text-h3 text-ink/90 sm:text-xl">Coin yig'ing, uni sovg'aga almashtiring</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/ariza" size="lg">Usta bo'lib qo'shilish</ButtonLink>
              <ButtonLink href="/kabinet" size="lg" variant="secondary">Kabinetga kirish</ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <main>
        <section id="qanday" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-14 sm:px-6 lg:py-20">
          <h2 className="text-h2 font-bold sm:text-h1">Uch qadamda ishlaydi</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="flex gap-4 border-t border-gold/60 pt-5 md:block">
                <Icon className="size-8 shrink-0 text-gold" aria-hidden />
                <div className="md:mt-5">
                  <h3 className="text-h3 font-semibold">{index + 1}. {title}</h3>
                  <p className="mt-1.5 text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="bosqichlar" className="scroll-mt-6 border-y border-line bg-card">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.5fr] lg:items-center lg:py-20">
            <div>
              <h2 className="text-h2 font-bold sm:text-h1">Faolligingiz rangda ko'rinadi</h2>
              <p className="mt-3 max-w-md text-muted">
                Bosqich so'nggi vaqtda olgan coiningizga qarab o'zgaradi. Coin olib tursangiz ko'tariladi, olmasangiz asta-sekin tushadi. Coinni sarflash bosqichga ta'sir qilmaydi.
              </p>
            </div>
            <ul className="grid grid-cols-4 gap-2.5 sm:gap-5">
              {levels.map((level) => (
                <li key={level.name} className="text-center">
                  <LevelPlate level={level} className="w-full" />
                  <p className="num mt-2 text-[0.75rem] text-muted sm:text-body">
                    {level.min_coins ? <><span className="text-ink">{formatNumber(level.min_coins)}</span> <span className="block sm:inline">coin</span></> : "Boshlanish"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-6 md:grid-cols-2 lg:py-20">
          <Image src="/images/roof-closeup.webp" alt="Profnastil tom yaqindan" width={1400} height={1000} sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[7/5] w-full rounded-lg border border-line object-cover" />
          <div>
            <h2 className="text-h2 font-bold sm:text-h1">Tomni 3D da tanlang</h2>
            <p className="mt-3 max-w-md text-muted">Profil turi va RAL rangini uy modelida ko'ring, kerakli listlar sonini bilib, hisoblash uchun ariza yuboring. Bu bo'lim sinov bosqichida.</p>
            <ButtonLink href="/konfigurator" variant="secondary" size="lg" className="mt-6">Konfiguratorni ochish</ButtonLink>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:justify-between">
          <div className="max-w-sm">
            <Logo withProduct />
            <p className="mt-4 text-muted">Profnastil, metall rezka va gibka, stellajlar. Coin naqd pulga yechilmaydi, faqat sovg'aga almashtiriladi.</p>
          </div>
          <nav aria-label="Pastki menyu">
            <ul className="grid grid-cols-2 gap-x-10 sm:gap-x-14">
              {[["/ariza", "Ariza qoldirish"], ["/kabinet", "Usta kabineti"], ["/konfigurator", "3D konfigurator"], ["/kirish/xodim", "Xodimlar uchun"]].map(([href, title]) => (
                <li key={href}><Link href={href} className="inline-flex min-h-11 items-center text-muted hover:text-gold-light">{title}</Link></li>
              ))}
            </ul>
          </nav>
          <p className="flex items-center gap-2 self-start text-muted"><Phone className="size-4 text-gold" aria-hidden />IRONEX ofisi, 09:00–18:00</p>
        </div>
      </footer>
    </>
  );
}
