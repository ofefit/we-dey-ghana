import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "We Dey Ghana",
  description: "Remote work opportunities connecting international businesses with talent in Ghana.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
