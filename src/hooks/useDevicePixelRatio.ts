"use client";

import { useEffect, useState } from "react";

export function useDevicePixelRatio(): number {
  const [dpr, setDpr] = useState(1);

  useEffect(() => {
    const update = () => {
      setDpr(window.devicePixelRatio || 1);
    };

    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return dpr;
}
