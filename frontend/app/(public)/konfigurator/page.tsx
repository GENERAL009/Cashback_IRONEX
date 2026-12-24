import type { Metadata } from "next";
import { Configurator } from "@/features/configurator/configurator";

export const metadata: Metadata = { title: "3D konfigurator" };

export default function Page() {
  return <Configurator />;
}
