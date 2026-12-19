import type { Metadata } from "next";
import "./globals.css";
import { env } from "@/lib/env";
import { AuthTransition } from "@/components/AuthTransition";
import { CursorWave } from "@/components/CursorWave";
import { VisitorsPromo } from "@/components/VisitorsPromo";

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "dcyou", template: "%s · dcyou" },
  description: "Seu pequeno universo: jogos, livros, música, pensamentos. Do seu jeito.",
  openGraph: { siteName: "dcyou", locale: "pt_BR", type: "website" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        <AuthTransition />
        <CursorWave />
        <VisitorsPromo />
      </body>
    </html>
  );
}