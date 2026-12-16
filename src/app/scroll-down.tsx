"use client";

import { useEffect, useState } from "react";

/** A round ↓ key (raised by `lift` px over a bar fixed at the bottom) in the bottom-right corner: jumps to the end of a long page. Hidden when the page is short or already at the bottom. */
export function ScrollDown({ lift = 0 }: { lift?: number }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const check = () => {
      const left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      setShow(left > 200);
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

  if (!show) return null;
  return (
    <button
      type="button"
      aria-label="To the bottom"
      title="To the bottom"
      onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" })}
      className="compass-key fixed right-4 bottom-4 z-40 flex h-12 w-12 items-center justify-center"
      style={{ borderRadius: "9999px", fontSize: "1.3rem", bottom: `calc(max(1rem, env(safe-area-inset-bottom)) + ${lift}px)` }}
    >
      ↓
    </button>
  );
}
