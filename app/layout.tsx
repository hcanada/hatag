import type { Metadata } from "next";
import { DM_Serif_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import BottomBar from "@/components/layout/bottom-bar";
import Footer from "@/components/layout/footer";
import NavBar from "@/components/layout/NavBar";
import NavigationBar from "@/components/layout/navigation-bar";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { Suspense } from "react";

const dmSerifDisplay = DM_Serif_Display({
  variable: "--font-dm-serif-display",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  display: "swap",
});

// Vercel sets this to the site's domain. Link previews need full addresses.
const siteHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(
    siteHost ? `https://${siteHost}` : "http://localhost:3000",
  ),
  title: { default: "Hatag", template: "%s · Hatag" },
  description: "Share and receive freely in your community.",
  openGraph: { siteName: "Hatag", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${dmSerifDisplay.variable} ${plusJakartaSans.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <div className="min-h-screen flex flex-col">
            <Suspense>
              <NavigationBar />
            </Suspense>
            <NavBar />
            <main className="flex-1 h-full min-h-0">{children}</main>
            <Footer />
            <BottomBar />
            {/* Above the bottom bar on a phone. */}
            <Toaster closeButton richColors mobileOffset={{ bottom: 80 }} />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
