
import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cognora — Beyond Memorization. Into Understanding.",
  description:
    "Cognora is an AI-powered conceptual learning platform that helps students understand concepts, apply knowledge, assess progress, and master what they learn.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="site-shell">
        <Suspense
          fallback={
            <div className="loading-card">
              Loading Cognora...
            </div>
          }
        >
          <AuthGate>
            <AppShell>{children}</AppShell>
          </AuthGate>
        </Suspense>
      </body>
    </html>
  );
}
