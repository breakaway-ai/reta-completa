import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito_Sans } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { tokens, tokenStyle } from "@/design/tokens";
import { testBadgeLabel } from "@/lib/env";
import "./globals.css";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", weight: ["500", "600", "700"] });
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--font-nunito", weight: ["400", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "Reta Completa",
  description: "Aparta la cancha cuando tu equipo de verdad paga. Fútbol, pádel, tenis y básquet.",
  icons: {
    icon: [
      { url: "/icon", type: "image/png" },
      { url: "/mark", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    apple: "/apple-icon",
  },
};

export const viewport: Viewport = {
  themeColor: tokens.cancha,
  colorScheme: "light",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const badge = testBadgeLabel();
  return (
    <html lang="es-MX" className={`${fraunces.variable} ${nunito.variable} h-full antialiased`} style={tokenStyle} suppressHydrationWarning>
      <body className="flex min-h-full flex-col font-sans text-tinta">
        <a href="#contenido" className="skip-link">
          Saltar al contenido
        </a>
        {badge ? (
          <p className="border-b border-cancha bg-papel px-4 py-2 text-center text-sm font-extrabold text-cancha">{badge}</p>
        ) : null}
        <div id="contenido" className="flex min-h-full flex-1 flex-col outline-none">
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
