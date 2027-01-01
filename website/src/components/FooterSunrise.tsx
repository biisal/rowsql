import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";
import { attachScrubbedTimeline } from "@/lib/scrubbed";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const WORDMARK_LETTERS = [..."RowSQL"];

export function FooterSunrise() {
  const rootRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const fitEl = fitRef.current;
    const wordEl = wordRef.current;
    if (!fitEl || !wordEl) {
      return;
    }

    const fitWordmarkWidth = () => {
      const containerWidth = fitEl.clientWidth;
      if (!containerWidth) {
        return;
      }
      wordEl.style.fontSize = "100px";
      const naturalWidth = wordEl.scrollWidth;
      wordEl.style.fontSize = "";
      if (!naturalWidth) {
        return;
      }
      const emRatio = naturalWidth / 100;
      wordEl.style.setProperty("--fs-em", (emRatio * 1.005).toFixed(4));
    };

    fitWordmarkWidth();
    const observer = new ResizeObserver(fitWordmarkWidth);
    observer.observe(fitEl);
    document.fonts?.ready.then(fitWordmarkWidth);
    document.fonts?.addEventListener?.("loadingdone", fitWordmarkWidth);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", fitWordmarkWidth);
    };
  }, []);

  useGSAP(
    () => {
      const rootEl = rootRef.current;
      if (!rootEl) {
        return;
      }
      const glowEl = rootEl.querySelector(".fs-glow");
      const mascotEl = rootEl.querySelector(".fs-mascot");
      const letters = rootEl.querySelectorAll(".fs-word > span");

      const mm = gsap.matchMedia();
      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          phone: "(max-width: 767px)",
        },
        (context) => {
          if (!context.conditions?.motion) {
            return;
          }
          const isPhone = Boolean(context.conditions.phone);
          const detachScrub = attachScrubbedTimeline(
            context,
            isPhone ? 0.35 : 0.6,
            (scrub) => {
              const tl = gsap.timeline({
                defaults: { ease: "none" },
                scrollTrigger: {
                  trigger: rootEl,
                  start: "clamp(top bottom)",
                  end: "max",
                  scrub,
                  invalidateOnRefresh: true,
                },
              });
              tl.fromTo(
                glowEl,
                { yPercent: 14, scaleX: 0.72, scaleY: 0.42, opacity: 0.55 },
                {
                  yPercent: 0,
                  scaleX: 1,
                  scaleY: 1,
                  opacity: 1,
                  duration: 1,
                  ease: "power2.out",
                },
                0,
              );
              gsap.set(letters, { yPercent: 104 });
              tl.to(
                letters,
                {
                  yPercent: 0,
                  duration: 0.5,
                  ease: "power3.out",
                  stagger: { each: isPhone ? 0.035 : 0.045, from: "center" },
                },
                0.12,
              );
              if (mascotEl) {
                tl.fromTo(
                  mascotEl,
                  { yPercent: 34, scale: 0.9, opacity: 0 },
                  {
                    yPercent: 0,
                    scale: 1,
                    opacity: 1,
                    duration: 0.65,
                    ease: "power3.out",
                  },
                  0.24,
                );
              }
              return tl;
            },
          );

          ScrollTrigger.create({
            trigger: rootEl,
            start: "top bottom",
            end: "bottom top",
            onToggle: (self) =>
              rootEl.toggleAttribute("data-awake", self.isActive),
          });

          return () => {
            detachScrub();
            rootEl.removeAttribute("data-awake");
          };
        },
      );

      const footerEl = rootEl.closest("footer");
      const navEl = document.querySelector(".nav") as HTMLElement | null;
      const lightFloodEl = document.querySelector(
        '[data-scene="light-flood"]',
      ) as HTMLElement | null;

      let navTrigger: ScrollTrigger | null = null;
      if (footerEl && navEl) {
        const navMidpoint = () => navEl.offsetTop + navEl.offsetHeight / 2;
        const syncNavNight = (self: ScrollTrigger) => {
          navEl.toggleAttribute("data-night", self.progress > 0);
        };
        navTrigger = ScrollTrigger.create({
          trigger: lightFloodEl ?? footerEl,
          start: () => {
            if (!lightFloodEl) {
              return `top ${navMidpoint()}px`;
            }
            if (lightFloodEl.classList.contains("is-live")) {
              return `top+=${0.65 * (lightFloodEl.offsetHeight - window.innerHeight)} top`;
            }
            return `bottom-=${0.16 * lightFloodEl.offsetHeight} ${navMidpoint()}px`;
          },
          end: "max",
          invalidateOnRefresh: true,
          onUpdate: syncNavNight,
          onRefresh: syncNavNight,
        });
      }

      return () => {
        navTrigger?.kill();
        mm.revert();
        navEl?.removeAttribute("data-night");
      };
    },
    { scope: rootRef },
  );

  return (
    <div ref={rootRef} className="foot-sunrise">
      <div className="fs-glow" aria-hidden="true" />
      <div ref={fitRef} className="fs-fit">
        <img
          src="/logo-dark.png"
          alt=""
          aria-hidden="true"
          className="fs-mascot"
          loading="lazy"
          decoding="async"
        />
        <a
          ref={wordRef}
          href="#top"
          className="fs-word"
          aria-label="RowSQL, back to top"
        >
          {WORDMARK_LETTERS.map((letter, index) => (
            <span key={`${letter}-${index}`} aria-hidden="true">
              {letter}
            </span>
          ))}
        </a>
      </div>
    </div>
  );
}
