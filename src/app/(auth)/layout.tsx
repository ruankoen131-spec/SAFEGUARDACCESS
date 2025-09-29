
"use client";

import { Logo } from "@/components/logo";
import Script from "next/script";
import React, { useEffect, useState, useRef } from "react";

// Declare the VANTA object coming from an external script to avoid TypeScript errors.
declare global {
  interface Window {
    VANTA: {
      NET: (options: {
        el: string | HTMLElement;
        mouseControls?: boolean;
        touchControls?: boolean;
        gyroControls?: boolean;
        minHeight?: number;
        minWidth?: number;
        scale?: number;
        scaleMobile?: number;
        color?: number;
        backgroundColor?: number;
        points?: number;
        maxDistance?: number;
        spacing?: number;
      }) => { destroy: () => void };
    };
    THREE: any;
  }
}


export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [vantaEffect, setVantaEffect] = useState<ReturnType<Window['VANTA']['NET']> | null>(null);
  const vantaRef = useRef<HTMLDivElement>(null);
  const [threeLoaded, setThreeLoaded] = useState(false);
  const [vantaLoaded, setVantaLoaded] = useState(false);

  // This useEffect hook initializes and cleans up the Vanta.js animation.
  useEffect(() => {
    if (threeLoaded && vantaLoaded && vantaRef.current && !vantaEffect) {
      const effect = window.VANTA.NET({
        el: vantaRef.current,
        mouseControls: true,
        touchControls: true,
        gyroControls: false,
        minHeight: 200.00,
        minWidth: 200.00,
        scale: 1.00,
        scaleMobile: 1.00,
        color: 0xfcf8f9,
        backgroundColor: 0x7030e,
        points: 9.00,
        maxDistance: 22.00,
        spacing: 13.00,
      });
      setVantaEffect(effect);
    }

    return () => {
      if (vantaEffect) {
        vantaEffect.destroy();
      }
    };
  }, [threeLoaded, vantaLoaded, vantaEffect]);

  return (
    <>
      <Script
        src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r134/three.min.js"
        strategy="afterInteractive"
        onLoad={() => setThreeLoaded(true)}
      />
      {threeLoaded && (
        <Script
          src="https://cdn.jsdelivr.net/npm/vanta@latest/dist/vanta.net.min.js"
          strategy="afterInteractive"
          onLoad={() => setVantaLoaded(true)}
        />
      )}
      <main className="flex min-h-screen flex-col items-center justify-center bg-transparent p-4">
        <div
          ref={vantaRef}
          className="fixed inset-0 w-full h-full -z-10"
        />
        <div className="w-full max-w-sm">
          <div className="mb-8 flex justify-center">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </>
  );
}
