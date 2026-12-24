import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Task Manager", template: "%s · Task Manager" },
  description: "Turn meeting notes into owned, dated action items.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
