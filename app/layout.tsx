import type { Metadata } from "next"
import { Inter, Big_Shoulders, IBM_Plex_Mono } from "next/font/google"
import "./globals.css"
import { getPublicBaseUrl } from "./_lib/public-url"
import { Toaster } from "sonner"
import AuthProvider from "./_providers/auth"
import ProgressProvider from "./_components/progress-bar"

const inter = Inter({ subsets: ["latin"], variable: "--vz-font-sans" })
// "Big Shoulders Display" na família — a variável cobre os pesos condensados
// e pesados que a identidade usa só pra títulos e para o logotipo.
const bigShoulders = Big_Shoulders({
  subsets: ["latin"],
  weight: ["600", "700", "900"],
  variable: "--vz-font-display",
})
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--vz-font-mono",
})

export const metadata: Metadata = {
  metadataBase: new URL(getPublicBaseUrl()),
  title: "Vez — Agenda online para barbeiro autônomo em Vila Velha",
  description:
    "Seu cliente marca o próprio horário pelo seu link, você só atende. Agenda online para barbeiro autônomo, sem bagunça de WhatsApp.",
  openGraph: { siteName: "Vez", locale: "pt_BR", type: "website" },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-br"
      className={`${inter.variable} ${bigShoulders.variable} ${plexMono.variable}`}
    >
      <body className="font-sans">
        <AuthProvider>
          <ProgressProvider>{children}</ProgressProvider>
        </AuthProvider>
        <Toaster />
      </body>
    </html>
  )
}
