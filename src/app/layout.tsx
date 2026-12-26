import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Skedul — Smart School Timetable Scheduler",
  description:
    "Constraint-aware lesson timetable generator for Nigerian primary and secondary schools. Plug in your teachers, classes, subjects and rules, then export a detailed Excel timetable.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG">
      <body className="antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
