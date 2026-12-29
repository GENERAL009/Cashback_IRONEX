import { appIcon } from "@/lib/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** iPhone bosh ekranidagi belgi. Burchagini iPhone o'zi yumaloqlaydi. */
export default function AppleIcon() {
  return appIcon(180, 0.66, 0);
}
