import type { Metadata } from "next";
import { MyClients } from "@/features/clients/my-clients";

export const metadata: Metadata = { title: "Mijozlarim" };

export default function Page() {
  return <MyClients />;
}
