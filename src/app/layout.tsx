import type { Metadata, Viewport } from "next";
import { Anybody, Familjen_Grotesk } from "next/font/google";
import "./globals.css";

// Başlık harfleri (değişken genişlik) ve metin
const cut = Anybody({
  variable: "--font-cut",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  display: "swap",
});

const text = Familjen_Grotesk({
  variable: "--font-text",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://kimbuadam.netlify.app"),
  title: "Kim Bu Adam? - Futbolcu Tahmin Oyunu",
  description: "Transfer ve kariyer geçmişinden futbolcuyu bulma oyunu. Günün futbolcusunu çöz, futbol bilgini test et!",
  applicationName: "Kim Bu Adam?",
  icons: {
    icon: [
      { url: "/icon.svg?v=8", type: "image/svg+xml" },
      { url: "/favicon-32x32.png?v=8", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png?v=8", type: "image/png", sizes: "16x16" },
      { url: "/favicon.ico?v=8", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png?v=8",
  },
  openGraph: {
    title: "Kim Bu Adam? - Futbolcu Tahmin Oyunu",
    description: "Transfer ve kariyer geçmişinden futbolcuyu bulma oyunu. Günün futbolcusunu çöz, futbol bilgini test et!",
    url: "https://kimbuadam.netlify.app",
    siteName: "Kim Bu Adam?",
    images: [
      {
        url: "/og-image.png?v=3",
        width: 1200,
        height: 630,
        alt: "Kim Bu Adam? - Futbolcu Tahmin Oyunu",
      },
    ],
    locale: "tr_TR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kim Bu Adam? - Futbolcu Tahmin Oyunu",
    description: "Transfer ve kariyer geçmişinden futbolcuyu bulma oyunu. Günün futbolcusunu çöz, futbol bilgini test et!",
    images: ["/og-image.png?v=3"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1b1a17" },
    { media: "(prefers-color-scheme: dark)", color: "#1b1a17" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      suppressHydrationWarning
      className={`${cut.variable} ${text.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("football_guess_theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme:dark)").matches)){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}})()`,
          }}
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
