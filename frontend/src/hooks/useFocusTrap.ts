import { useEffect, useRef, type RefObject } from "react";
export function useFocusTrap(ref: RefObject<HTMLElement>, active: boolean, onClose?: () => void) {
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (!active || !ref.current) return;
    const previous = document.activeElement as HTMLElement | null;
    const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex="0"]') || []).filter(e => e.getClientRects().length > 0);
    items()[0]?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && close.current) { e.preventDefault(); close.current(); }
      if (e.key !== "Tab") return;
      const list = items(), first = list[0], last = list[list.length-1];
      if (e.shiftKey && (document.activeElement === first || !ref.current?.contains(document.activeElement))) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !ref.current?.contains(document.activeElement))) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown",key);
    return () => { document.removeEventListener("keydown",key); if (previous?.isConnected) previous.focus(); };
  },[active,ref]);
}
