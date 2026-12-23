import { AppIcon } from "@/components/layout/app-icon";
import { ImageResponse } from "next/og";

/** The icon in the browser tab. */
export const size = { width: 96, height: 96 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<AppIcon size={96} rounded />, size);
}
