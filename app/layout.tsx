import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Store Order Metrics",
  description: "Order and returns metrics for the store order history dataset.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
