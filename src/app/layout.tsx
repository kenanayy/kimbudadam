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
  title: "Who Is This? - Footballer Guessing Game",
  description: "Guess the footballer from their transfers and career path. Solve the player of the day and test your football knowledge!",
  applicationName: "Who Is This?",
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
    title: "Who Is This? - Footballer Guessing Game",
    description: "Guess the footballer from their transfers and career path. Solve the player of the day and test your football knowledge!",
    url: "https://kimbuadam.netlify.app",
    siteName: "Who Is This?",
    images: [
      {
        url: "/og-image.png?v=4",
        width: 1200,
        height: 630,
        alt: "Who Is This? - Footballer Guessing Game",
      },
    ],
    locale: "en_GB",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Who Is This? - Footballer Guessing Game",
    description: "Guess the footballer from their transfers and career path. Solve the player of the day and test your football knowledge!",
    images: ["/og-image.png?v=4"],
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
      lang="en"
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
