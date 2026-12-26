import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { ClosetProvider } from "@/components/closet";
import { Shell } from "@/components/shell";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Wardrobe",
  description: "Your clothes, sorted and ready to mix and match.",
  robots: { index: false },
  appleWebApp: { capable: true, title: "Wardrobe" },
};
export const viewport: Viewport = { themeColor: "#e4e8ec", viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <ClosetProvider>
          <Shell>{children}</Shell>
        </ClosetProvider>
      </body>
    </html>
  );
}
