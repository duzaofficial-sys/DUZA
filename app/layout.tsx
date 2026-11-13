import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "./Navbar";
import SmoothNav from './SmoothNav'
import AccessGuard from "./AccessGuard";
import CartGuard from './CartGuard'
import RefCapture from './RefCapture'
import Script from 'next/script'
import UserAlerts from './UserAlerts'
import SiteFooter from './SiteFooter'
import GuideTour from './GuideTour'
import SetupGate from './SetupGate'
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DUZA",
  description: "Shop from local vendors near you",
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
   <html lang="en" suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Navbar />
        <SetupGate />
        <Script id="theme-init" strategy="beforeInteractive">
          {`try{if(localStorage.getItem('theme')==='dark'){document.documentElement.setAttribute('data-theme','dark')}}catch(e){}`}
        </Script>
        <CartGuard />
        <UserAlerts />
        <RefCapture />
        <SmoothNav />
        <GuideTour />
        <AccessGuard>{children}</AccessGuard>
        <SiteFooter />
      </body>
    </html>
  );
}