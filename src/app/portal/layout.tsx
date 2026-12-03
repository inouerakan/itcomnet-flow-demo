import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { isPortalEnabled } from "@/lib/portal/feature";
import "./portal.css";

export const dynamic = "force-dynamic";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-portal-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Staff Portal — IT-Com Net",
  description: "Internal sales recap, purchasing, inventory, and client portal for IT-Com Net.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  if (!isPortalEnabled()) {
    notFound();
  }

  return (
    <div className={`portal-theme ${plusJakarta.variable}`}>
      {children}
    </div>
  );
}
