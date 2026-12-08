"use client";

import React, { useEffect, useState } from "react";

export function ReadingProgress({ color }: { color: string }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      if (total <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="no-print fixed top-0 left-0 z-50 h-1 w-full bg-transparent">
      <div
        className="h-full transition-[width] duration-75"
        style={{ width: `${progress}%`, backgroundColor: color }}
      />
    </div>
  );
}
