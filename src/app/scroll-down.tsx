"use client";

import { useEffect, useState } from "react";

/** A round ↓ key (raised by `lift` px over a bar fixed at the bottom) in the bottom-right corner: jumps to the end of a long page. At the bottom it turns into ↑, back to the top. Hidden when the page is short. With `both`, ↑ and ↓ stand together, each while there is somewhere to go. */
export function ScrollDown({ lift = 0, both = false }: { lift?: number; both?: boolean }) {
  const [way, setWay] = useState({ up: false, down: false });

  useEffect(() => {
    const check = () => {
      const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      const next = { up: window.scrollY > 200, down: left > 200 };
      setWay((was) => (was.up === next.up && was.down === next.down ? was : next));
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

  const key = (to: "down" | "up") => {
    const label = to === "down" ? "To the bottom" : "To the top";
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => window.scrollTo({ top: to === "down" ? document.documentElement.scrollHeight : 0, behavior: "smooth" })}
        className="compass-key flex h-12 w-12 items-center justify-center"
        style={{ borderRadius: "9999px", fontSize: "1.3rem" }}
      >
        {to === "down" ? "↓" : "↑"}
      </button>
    );
  };

  if (!way.up && !way.down) return null;
  return (
    <div className="fixed right-4 z-40 flex flex-col gap-2" style={{ bottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${lift}px)` }}>
      {way.up && (both || !way.down) && key("up")}
      {way.down && key("down")}
    </div>
  );
}
