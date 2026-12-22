"use client";

import { useEffect, useState } from "react";

/** A round ↓ key (raised by `lift` px over a bar fixed at the bottom) in the bottom-right corner: jumps to the end of a long page. At the bottom it turns into ↑, back to the top. Hidden when the page is short. */
export function ScrollDown({ lift = 0 }: { lift?: number }) {
  const [way, setWay] = useState<"down" | "up" | null>(null);

  useEffect(() => {
    const check = () => {
      const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      setWay(left > 200 ? "down" : window.scrollY > 200 ? "up" : null);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(document.body);
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  if (!way) return null;
  const label = way === "down" ? "To the bottom" : "To the top";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => window.scrollTo({ top: way === "down" ? document.documentElement.scrollHeight : 0, behavior: "smooth" })}
      className="compass-key fixed right-4 bottom-4 z-40 flex h-12 w-12 items-center justify-center"
      style={{ borderRadius: "9999px", fontSize: "1.3rem", bottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${lift}px)` }}
    >
      {way === "down" ? "↓" : "↑"}
    </button>
  );
}
