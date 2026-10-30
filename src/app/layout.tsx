import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
export const metadata: Metadata = {title: "JobOS — Your next chapter", description:"A focused workspace for your Canadian job search."};
export default function RootLayout({children}: Readonly<{children:React.ReactNode}>) {return <html lang="en"><body><AppShell>{children}</AppShell></body></html>;}
