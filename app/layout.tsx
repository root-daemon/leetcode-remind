import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DSA Tracker",
  description: "Personal DSA revision tracker + reminders",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "DSA Tracker",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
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
