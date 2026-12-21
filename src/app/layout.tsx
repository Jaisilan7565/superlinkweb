import type { Metadata } from "next";
import { Archivo, Inter, Manrope } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["500", "600", "700", "800"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
/** Wide display face used only by the pinned section titles (SectionRail). */
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "SuperLink IT Services | AI Software, Custom Apps & Enterprise Connectivity",
    template: "%s | SuperLink IT Services",
  },
  description:
    "SuperLink IT Services builds AI-powered software for hospitals, schools, ISPs and enterprises, plus custom apps, cloud, cybersecurity and PAN-India connectivity. Based in Bengaluru.",
};

/** Shared by the public site and the admin panel: fonts and global styles only. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} ${inter.variable} ${archivo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
