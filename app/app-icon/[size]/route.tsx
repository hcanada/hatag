import { AppIcon } from "@/components/layout/app-icon";
import { ImageResponse } from "next/og";

// The icons for the manifest, made once at build time. "maskable" fills the
// square, because Android cuts its own shape out of it.
const ICONS: Record<string, { size: number; rounded: boolean }> = {
  "192": { size: 192, rounded: true },
  "512": { size: 512, rounded: true },
  maskable: { size: 512, rounded: false },
};

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(ICONS).map((size) => ({ size }));
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size, rounded } = ICONS[(await params).size];
  return new ImageResponse(<AppIcon size={size} rounded={rounded} />, {
    width: size,
    height: size,
  });
}
