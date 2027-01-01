import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

export function useSmoothStage(): void {
  useEffect(() => {
    const html = document.documentElement;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    let lenis: Lenis | null = null;
    let onFrame: ((timeSeconds: number) => void) | null = null;

    if (!reduced && !touch) {
      lenis = new Lenis({
        lerp: 0.12,
        smoothWheel: true,
        anchors: true,
        autoRaf: false,
      });
      lenis.on("scroll", ScrollTrigger.update);
      onFrame = (timeSeconds: number) => {
        lenis?.raf(timeSeconds * 1000);
      };
      gsap.ticker.add(onFrame);
      gsap.ticker.lagSmoothing(0);
      html.classList.add("is-smooth");
    }

    const handleReady = () => {
      ScrollTrigger.refresh();
    };

    const imageDecodes = [...document.querySelectorAll("img")]
      .filter((img) => !img.complete)
      .map((img) => img.decode().catch(() => {}));

    Promise.all([document.fonts?.ready, ...imageDecodes]).then(() => {
      ScrollTrigger.refresh();
      window.dispatchEvent(new Event("stage:ready"));
      const hashId = decodeURIComponent(window.location.hash.slice(1));
      const target = hashId ? document.getElementById(hashId) : null;
      if (target) {
        if (lenis) {
          lenis.scrollTo(target, { immediate: true, force: true });
        } else {
          target.scrollIntoView();
        }
      }
    });

    window.addEventListener("load", handleReady);

    return () => {
      window.removeEventListener("load", handleReady);
      if (onFrame) {
        gsap.ticker.remove(onFrame);
      }
      lenis?.destroy();
      html.classList.remove("is-smooth");
    };
  }, []);
}
