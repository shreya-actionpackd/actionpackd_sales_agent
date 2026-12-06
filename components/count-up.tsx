"use client";

import { useEffect, useState } from "react";
import { inr } from "@/lib/money";

export function CountUp({ value, kind = "number" }: { value: number; kind?: "number" | "inr" }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setShown(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / 700);
      const eased = 1 - (1 - progress) ** 3;
      setShown(value * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const text = kind === "inr" ? inr(Math.round(shown)) : Math.round(shown).toLocaleString("en-IN");
  return <b>{text}</b>;
}
