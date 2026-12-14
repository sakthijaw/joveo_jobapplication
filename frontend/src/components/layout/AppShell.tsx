import { BudgetBanner } from "./BudgetBanner";
import type { ReactNode } from "react";
export function AppShell({ children }: { children: ReactNode }) { return <><BudgetBanner/><main id="main-content" className="app-main">{children}</main></>; }
