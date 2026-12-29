import { appIcon } from "@/lib/app-icon";

/** Android belgilari, app/manifest.ts shularga havola beradi */
const ICONS: Record<string, () => Response> = {
  "192.png": () => appIcon(192, 0.72, 10),
  "512.png": () => appIcon(512, 0.72, 10),
  // Android belgini doira yoki kvadrat qilib kesadi: chetidan ko'proq joy qoldirilgan
  "maskable.png": () => appIcon(512, 0.58, 0),
};

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return Object.hasOwn(ICONS, name) ? ICONS[name]() : new Response(null, { status: 404 });
}
