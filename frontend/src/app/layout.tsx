import "./globals.css";

import type { ReactNode } from "react";

export const metadata = {
  title: "AI Dungeon Master",
  description: "Chat-first AI dungeon master prototype",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
