import type { Metadata, Viewport } from "next";
import { NOME_APP } from "@/lib/config";
import { RegistrarServiceWorker } from "@/components/registrar-sw";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: NOME_APP, template: `%s · ${NOME_APP}` },
  description: "Pendências, agenda, ponto, calendário e currículo dos professores do Bright Bee.",
  appleWebApp: { capable: true, title: "Bright Bee", statusBarStyle: "default" },
  icons: { icon: "/icone-192.png", apple: "/icone-apple.png" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f5f1" },
    { media: "(prefers-color-scheme: dark)", color: "#12141b" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full font-sans">
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
