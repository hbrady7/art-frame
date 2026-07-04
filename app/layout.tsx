import type { Metadata } from "next";
import { EB_Garamond } from "next/font/google";
import "./globals.css";

const plaque = EB_Garamond({
  variable: "--font-plaque",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Art Frame",
  description: "One artwork on the wall, rehung overnight.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={plaque.variable}>{children}</body>
    </html>
  );
}
