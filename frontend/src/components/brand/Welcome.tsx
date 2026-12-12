import { useEffect } from "react";
import { motion } from "motion/react";
import { useAuth } from "@/hooks/useAuth";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { LogoMark } from "./LogoMark";
export function Welcome() {
  const { welcome, dismissWelcome } = useAuth(); const reduced = useReducedMotion();
  const { data } = useQuery({ queryKey:["runs"], queryFn:()=>api.listRuns(50), enabled:Boolean(welcome) });
  useEffect(()=>{ if(!welcome)return; const t=setTimeout(dismissWelcome,reduced?300:1500); const skip=()=>dismissWelcome(); addEventListener("keydown",skip,{once:true}); addEventListener("pointerdown",skip,{once:true}); return()=>{clearTimeout(t);removeEventListener("keydown",skip);removeEventListener("pointerdown",skip);};},[welcome,dismissWelcome,reduced]);
  if(!welcome)return null;
  const count=data?.items.filter(r=>r.status==="completed").length||0;
  return <motion.div className="welcome-overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} role="status" aria-live="polite"><LogoMark size={72}/><motion.h1 initial={{clipPath:"inset(0 100% 0 0)"}} animate={{clipPath:"inset(0 0% 0 0)"}} transition={{duration:reduced?.1:.65}}>{welcome.first?"Welcome":"Welcome back"}, {welcome.name.split(" ")[0]}.</motion.h1><p>{new Date().toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})} · {count} {count===1?"brief":"briefs"} ready</p><button className="intro-skip" onClick={dismissWelcome}>Continue <span className="dot"/></button></motion.div>;
}
