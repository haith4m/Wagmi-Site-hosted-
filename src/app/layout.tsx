import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { MotionDirector } from "@/components/motion/motion-director";

const display = localFont({
  src: "../../public/fonts/archivo-black-latin.woff2",
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

const body = localFont({
  src: "../../public/fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-body",
  display: "swap",
});

const script = localFont({
  src: "../../public/fonts/caveat-latin.woff2",
  weight: "600 700",
  variable: "--font-script",
  display: "swap",
});

const kicker = localFont({
  src: [
    { path: "../../public/fonts/space-mono-regular-latin.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/space-mono-bold-latin.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-kicker",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "WAGMI Club — Run Together",
    template: "%s · WAGMI Club",
  },
  description: "WAGMI Club — premium London running club. Running. Community. Progress.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${script.variable} ${kicker.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <Script
          id="wagmi-theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var t=localStorage.getItem("wagmi-theme");if(t!=="light"&&t!=="dark"){t="light";}document.documentElement.classList.toggle("dark",t==="dark");document.documentElement.style.colorScheme=t;}catch(e){}})();',
          }}
        />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col bg-background text-foreground">
        <MotionDirector />
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
