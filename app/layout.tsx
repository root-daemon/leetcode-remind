import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DSA Tracker",
  description: "Personal DSA revision tracker + reminders",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-zinc-100 font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
