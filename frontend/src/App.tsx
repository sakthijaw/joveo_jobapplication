import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { PillNavbar } from "@/components/layout/PillNavbar";
import { Footer } from "@/components/layout/Footer";
import { Welcome } from "@/components/brand/Welcome";
import { OrbitSpinner } from "@/components/brand/LogoMark";
const Onboarding=lazy(()=>import("@/pages/Onboarding"));
const Landing=lazy(()=>import("@/pages/Landing"));
const Login=lazy(()=>import("@/pages/Login"));
const Signup=lazy(()=>import("@/pages/Signup"));
const Dashboard=lazy(()=>import("@/pages/Dashboard"));
const NewScout=lazy(()=>import("@/pages/NewScout"));
const Mission=lazy(()=>import("@/pages/Mission"));
const Brief=lazy(()=>import("@/pages/Brief"));
const History=lazy(()=>import("@/pages/History"));
const Settings=lazy(()=>import("@/pages/Settings"));
const HowItWorks=lazy(()=>import("@/pages/PublicPages").then(m=>({default:m.HowItWorks})));
const UseCases=lazy(()=>import("@/pages/PublicPages").then(m=>({default:m.UseCases})));
const Trust=lazy(()=>import("@/pages/PublicPages").then(m=>({default:m.Trust})));
const About=lazy(()=>import("@/pages/PublicPages").then(m=>({default:m.About})));
const Terms=lazy(()=>import("@/pages/PublicPages").then(m=>({default:m.Terms})));
const NotFound=lazy(()=>import("@/pages/PublicPages").then(m=>({default:m.NotFound})));
const client=new QueryClient({defaultOptions:{queries:{retry:1,refetchOnWindowFocus:false}}});
function Frame(){const location=useLocation();const authPage=["/login","/signup"].includes(location.pathname);const inApp=location.pathname.startsWith("/app");
  useEffect(()=>{if(location.hash){requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"}));}else window.scrollTo(0,0);document.title="SaVi Scout — Every hiring insight, source-audited.";},[location]);
  return <><a href="#main-content" className="sr-only focus:not-sr-only fixed top-0 left-0 z-[110] bg-white p-3">Skip to content</a><Welcome/><div className="paper-grain" aria-hidden="true"/>{!authPage&&<PillNavbar variant={inApp?"app":"public"}/>}
  <Suspense fallback={<main className="min-h-screen flex items-center justify-center" aria-label="Loading page"><OrbitSpinner size={40}/></main>}><Routes>
    <Route path="/" element={<Landing/>}/><Route path="/how-it-works" element={<HowItWorks/>}/><Route path="/use-cases" element={<UseCases/>}/><Route path="/trust" element={<Trust/>}/><Route path="/security" element={<Navigate to="/trust" replace/>}/><Route path="/about" element={<About/>}/><Route path="/terms" element={<Terms/>}/><Route path="/login" element={<Login/>}/><Route path="/signup" element={<Signup/>}/>
    <Route path="/app/onboarding" element={<ProtectedRoute><Onboarding/></ProtectedRoute>}/><Route path="/app" element={<ProtectedRoute><Dashboard/></ProtectedRoute>}/><Route path="/app/new" element={<ProtectedRoute><NewScout/></ProtectedRoute>}/><Route path="/app/runs/:runId" element={<ProtectedRoute><Mission/></ProtectedRoute>}/><Route path="/app/briefs/:runId" element={<ProtectedRoute><Brief/></ProtectedRoute>}/><Route path="/app/briefs" element={<ProtectedRoute><History/></ProtectedRoute>}/><Route path="/app/history" element={<Navigate to="/app/briefs" replace/>}/><Route path="/app/settings" element={<ProtectedRoute><Settings/></ProtectedRoute>}/><Route path="*" element={<NotFound/>}/>
  </Routes></Suspense>{!authPage&&<Footer/>}</>;
}
export default function App(){return <QueryClientProvider client={client}><AuthProvider><BrowserRouter><Frame/></BrowserRouter></AuthProvider></QueryClientProvider>;}
