import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect } from "react";
import { attachScrubbedTimeline } from "@/lib/scrubbed";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface HeroMotionConfig {
  frame: { y: number; rotateX: number; scale: number };
  tabs: number;
  drift: readonly [number, number, number, number];
  glow: number;
  fade: number;
}

const DESKTOP_CONFIG: HeroMotionConfig = {
  frame: { y: 40, rotateX: 26, scale: 0.84 },
  tabs: 22,
  drift: [-140, -96, -64, -40],
  glow: 4,
  fade: 0.2,
};

const PHONE_CONFIG: HeroMotionConfig = {
  frame: { y: 18, rotateX: 12, scale: 0.94 },
  tabs: 10,
  drift: [-56, -40, -28, -18],
  glow: 6,
  fade: 0.45,
};

function computeOffsetTop(node: HTMLElement): number {
  let offset = 0;
  let current: HTMLElement | null = node;
  while (current) {
    offset += current.offsetTop;
    current = current.offsetParent as HTMLElement | null;
  }
  return offset;
}

export function HeroMotion() {
  useGSAP(() => {
    const heroEl = document.querySelector(".hero") as HTMLElement | null;
    if (!heroEl) {
      return;
    }
    const sceneEl = heroEl.querySelector(".work-scene") as HTMLElement | null;
    const frameEl = heroEl.querySelector(".work-frame") as HTMLElement | null;
    const tabsEl = heroEl.querySelector(".work .tabs") as HTMLElement | null;
    const copyEl = heroEl.querySelector(".hero-copy") as HTMLElement | null;
    if (!sceneEl || !frameEl || !tabsEl || !copyEl) {
      return;
    }
    const driftTargets = [
      heroEl.querySelector(".hero-pill"),
      heroEl.querySelector(".hero-title"),
      heroEl.querySelector(".hero-copy > p"),
      heroEl.querySelector(".hero-actions"),
    ];
    const glowEl = heroEl.querySelector(".hero-glow");

    const mm = gsap.matchMedia();
    mm.add(
      {
        wide: "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
        narrow:
          "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
      },
      (context) => {
        const config = context.conditions?.wide ? DESKTOP_CONFIG : PHONE_CONFIG;
        return attachScrubbedTimeline(context, 0.5, (scrub) => {
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              start: 0,
              end: () =>
                Math.max(
                  320,
                  computeOffsetTop(sceneEl) - window.innerHeight * 0.2,
                ),
              scrub,
              invalidateOnRefresh: true,
            },
          });

          tl.fromTo(frameEl, config.frame, { y: 0, rotateX: 0, scale: 1 }, 0)
            .fromTo(tabsEl, { y: config.tabs }, { y: 0 }, 0)
            .fromTo(
              copyEl,
              { opacity: 1 },
              { opacity: config.fade, ease: "power1.in" },
              0,
            );

          driftTargets.forEach((target, index) => {
            if (target) {
              tl.fromTo(target, { y: 0 }, { y: config.drift[index] }, 0);
            }
          });

          if (glowEl) {
            tl.fromTo(
              glowEl,
              { yPercent: 0, scale: 1 },
              { yPercent: config.glow, scale: 1.06 },
              0,
            );
          }
          return tl;
        });
      },
    );

    return () => mm.revert();
  });

  useEffect(() => {
    const heroTopEl = document.querySelector("[data-hero]");
    if (!heroTopEl) {
      return;
    }
    let visible = true;
    const syncAnimationState = () => {
      heroTopEl.toggleAttribute("data-asleep", !visible || document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncAnimationState();
    });
    observer.observe(heroTopEl);
    document.addEventListener("visibilitychange", syncAnimationState);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncAnimationState);
      heroTopEl.removeAttribute("data-asleep");
    };
  }, []);

  return null;
}
