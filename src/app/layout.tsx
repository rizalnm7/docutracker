import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocTracker",
  description: "Sistem manajemen dokumen internal",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
