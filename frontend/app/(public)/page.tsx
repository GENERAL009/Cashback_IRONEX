import Link from "next/link";
import { api } from "@/lib/api/client";

// API holati har so'rovda tekshiriladi, build paytida emas
export const dynamic = "force-dynamic";

async function isApiUp() {
  try {
    const { data } = await api.GET("/api/v1/health", { cache: "no-store" });
    return data?.status === "ok";
  } catch {
    return false;
  }
}

export default async function Page() {
  return (
    <main>
      <h1>IRONEX Cashback</h1>
      <p>API: {(await isApiUp()) ? "ishlayapti" : "javob bermayapti"}</p>
      <ul>
        <li>
          <Link href="/ariza">Ariza qoldirish</Link>
        </li>
        <li>
          <Link href="/kirish">Kirish</Link>
        </li>
        <li>
          <Link href="/kabinet">Usta kabineti</Link>
        </li>
        <li>
          <Link href="/admin">Adminka</Link>
        </li>
      </ul>
    </main>
  );
}
