import { BudgetBanner } from "@/components/layout/BudgetBanner";
import { Footer } from "@/components/layout/Footer";
import { PillNavbar } from "@/components/layout/PillNavbar";
import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-bg">
      <PillNavbar variant="app" />
      <BudgetBanner />
      <main className="flex-1 mx-auto w-full max-w-[1280px] px-6 md:px-10 pt-24 pb-16">
        {children}
      </main>
      <Footer />
    </div>
  );
}
