import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Discussion Lab",
  description: "複数のAIが同じテーマを議論し、論点を整理するWebアプリ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
