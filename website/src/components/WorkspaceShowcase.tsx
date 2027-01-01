import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRightIcon,
  BrandMark,
  GitHubIcon,
  PauseIcon,
  PlayIcon,
  ReplayIcon,
} from "@/components/Icons";
import { WorkspaceWindow } from "@/components/WorkspaceWindow";
import {
  ROWSQL_GITHUB_URL,
  ROWSQL_RELEASES_URL,
  ROWSQL_VERSION,
} from "@/data/content";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type DemoMode = "armed" | "running" | "paused" | "done";

function enterDelay(index: number): CSSProperties {
  return { "--enter-i": index } as CSSProperties;
}

function resetWorkspaceDom(windowEl: HTMLElement): void {
  windowEl
    .querySelectorAll("[data-step]")
    .forEach((el) => el.setAttribute("data-s", "wait"));
  windowEl.querySelector(".tcw-panel")?.setAttribute("data-tab", "diff");
  windowEl.removeAttribute("data-run");
  windowEl.removeAttribute("data-paused");
}

function restoreCompletedWorkspaceDom(windowEl: HTMLElement): void {
  windowEl
    .querySelectorAll("[data-step]")
    .forEach((el) => el.setAttribute("data-s", "done"));
  windowEl.querySelector(".tcw-panel")?.setAttribute("data-tab", "browser");
  windowEl.removeAttribute("data-run");
  windowEl.removeAttribute("data-paused");
}

export function WorkspaceShowcase() {
  const stageRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<() => void>(() => {});
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const [mode, setMode] = useState<DemoMode>("armed");

  const handleSelectTab = useCallback((tab: "browser" | "diff") => {
    const stageEl = stageRef.current;
    if (!stageEl) {
      return;
    }
    const panelEl = stageEl.querySelector(".tcw-panel") as HTMLElement | null;
    const indEl = stageEl.querySelector(".tcw-tab-ind") as HTMLElement | null;
    const diffPane = stageEl.querySelector(
      ".tcw-pane-diff",
    ) as HTMLElement | null;
    const browserPane = stageEl.querySelector(
      ".tcw-pane-browser",
    ) as HTMLElement | null;
    if (!panelEl || !indEl || !diffPane || !browserPane) {
      return;
    }

    if (timelineRef.current?.isActive()) {
      timelineRef.current.pause();
      stageEl.querySelector(".tcw")?.setAttribute("data-paused", "");
      setMode("paused");
    }

    panelEl.setAttribute("data-tab", tab);
    gsap.to(indEl, {
      x: tab === "diff" ? 100 : 0,
      duration: 0.35,
      ease: "power3.inOut",
    });
    gsap.to(diffPane, {
      autoAlpha: tab === "diff" ? 1 : 0,
      duration: 0.22,
      ease: "power1.out",
    });
    gsap.to(browserPane, {
      autoAlpha: tab === "browser" ? 1 : 0,
      duration: 0.22,
      ease: "power1.out",
    });
  }, []);

  useGSAP(
    () => {
      const stageEl = stageRef.current;
      if (!stageEl) {
        return;
      }
      const liftEl = stageEl.querySelector(".tcw-lift") as HTMLElement | null;
      const windowEl = stageEl.querySelector(".tcw") as HTMLElement | null;
      const glowEl = stageEl.querySelector(".tcw-glow") as HTMLElement | null;
      const flareEl = stageEl.querySelector(".tcw-flare") as HTMLElement | null;
      if (!liftEl || !windowEl || !glowEl || !flareEl) {
        return;
      }

      const mm = gsap.matchMedia();
      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          wide: "(min-width: 768px)",
        },
        (context) => {
          const motion = Boolean(context.conditions?.motion);
          const wide = Boolean(context.conditions?.wide);
          if (!motion) {
            restoreCompletedWorkspaceDom(windowEl);
            return;
          }

          gsap
            .timeline({
              defaults: { ease: "none" },
              scrollTrigger: {
                trigger: stageEl,
                start: "top bottom",
                end: wide ? "top 40%" : "top 58%",
                scrub: true,
              },
            })
            .fromTo(
              liftEl,
              wide
                ? {
                    yPercent: 24,
                    rotationX: 28,
                    scale: 0.88,
                    transformOrigin: "50% 100%",
                  }
                : { y: 72 },
              { yPercent: 0, y: 0, rotationX: 0, scale: 1 },
              0,
            )
            .fromTo(
              glowEl,
              {
                autoAlpha: 0.5,
                scaleX: 0.72,
                scaleY: 0.5,
                transformOrigin: "50% 100%",
              },
              { autoAlpha: 1, scaleX: 1, scaleY: 1 },
              0,
            );

          resetWorkspaceDom(windowEl);

          const queryAll = (selector: string) => [
            ...windowEl.querySelectorAll<HTMLElement>(selector),
          ];
          const steps = queryAll("[data-step]");
          const files = queryAll("[data-file]");
          const pageCol = windowEl.querySelector(
            ".tcw-page-col",
          ) as HTMLElement;
          const viewEl = windowEl.querySelector(".tcw-view") as HTMLElement;
          const tl = gsap.timeline({
            paused: true,
            defaults: { ease: "expo.out", duration: 0.6 },
          });
          timelineRef.current = tl;

          const revealUp = (
            target: gsap.TweenTarget,
            time: number,
            stagger = 0,
          ) => {
            tl.fromTo(
              target,
              { autoAlpha: 0, y: 10 },
              { autoAlpha: 1, y: 0, stagger },
              time,
            );
          };

          const revealFade = (
            target: gsap.TweenTarget,
            time: number,
            stagger = 0,
          ) => {
            tl.fromTo(
              target,
              { autoAlpha: 0 },
              { autoAlpha: 1, duration: 0.5, ease: "power2.out", stagger },
              time,
            );
          };

          const revealPop = (
            target: gsap.TweenTarget,
            time: number,
            stagger = 0,
          ) => {
            tl.fromTo(
              target,
              { autoAlpha: 0, scale: 0.5 },
              { autoAlpha: 1, scale: 1, duration: 0.5, stagger },
              time,
            );
          };

          const setStepState = (index: number, state: string, time: number) => {
            tl.call(
              () => steps[index]?.setAttribute("data-s", state),
              undefined,
              time,
            );
          };

          tl.call(
            () => windowEl.setAttribute("data-run", "running"),
            undefined,
            0,
          );
          revealUp(windowEl.querySelector('[data-say="start"]'), 0.15);

          const stepWindows: ReadonlyArray<readonly [number, number]> = [
            [0.7, 1.55],
            [1.65, 2.35],
            [2.45, 3.15],
            [3.25, 4.4],
            [4.5, 5.4],
            [5.5, 7.75],
          ];

          stepWindows.forEach(([start, end], index) => {
            revealUp(steps[index], start);
            setStepState(index, "run", start);
            setStepState(index, "done", end);
          });

          revealPop(queryAll(".tcw-sw i"), 1, 0.07);
          revealFade(steps[2]?.querySelector(".tcw-meta"), 2.65);
          revealFade(steps[3]?.querySelector(".tcw-meta"), 3.5);
          revealFade(steps[4]?.querySelector(".tcw-meta"), 4.75);
          revealFade(steps[5]?.querySelector(".tcw-meta"), 6.9);

          tl.fromTo(
            windowEl.querySelector(".tcw-diff-empty"),
            { autoAlpha: 1 },
            { autoAlpha: 0, duration: 0.2, ease: "none" },
            0.3,
          );
          [0.35, 1.9, 3.25].forEach((time, idx) => {
            if (files[idx]) {
              revealUp(files[idx], time);
            }
          });
          revealFade(windowEl.querySelector(".tcw-code"), 3.4);
          revealUp(queryAll(".tcw-code > span"), 3.5, 0.08);

          tl.call(
            () =>
              windowEl
                .querySelector(".tcw-panel")
                ?.setAttribute("data-tab", "browser"),
            undefined,
            4.55,
          )
            .fromTo(
              windowEl.querySelector(".tcw-tab-ind"),
              { x: 100 },
              { x: 0, duration: 0.5, ease: "power3.inOut" },
              4.55,
            )
            .fromTo(
              windowEl.querySelector(".tcw-pane-diff"),
              { autoAlpha: 1 },
              { autoAlpha: 0, duration: 0.25, ease: "power1.out" },
              4.6,
            )
            .fromTo(
              windowEl.querySelector(".tcw-pane-browser"),
              { autoAlpha: 0 },
              { autoAlpha: 1, duration: 0.3, ease: "power1.out" },
              4.65,
            )
            .fromTo(
              windowEl.querySelector(".tcw-page"),
              { clipPath: "inset(0% 0% 100% 0%)" },
              {
                clipPath: "inset(0% 0% 0% 0%)",
                duration: 1,
                ease: "expo.inOut",
              },
              4.8,
            )
            .fromTo(
              pageCol,
              { scale: 1.08, transformOrigin: "50% 0%" },
              { scale: 1, duration: 1.4 },
              4.8,
            )
            .fromTo(
              flareEl,
              { autoAlpha: 0, scale: 0.85 },
              { autoAlpha: 1, scale: 1, duration: 0.7, ease: "power2.out" },
              4.75,
            )
            .to(
              flareEl,
              { autoAlpha: 0, duration: 1.8, ease: "power2.inOut" },
              5.5,
            );

          const scrollDownTween = gsap.fromTo(
            pageCol,
            { y: 0 },
            {
              y: () => -Math.max(0, pageCol.offsetHeight - viewEl.clientHeight),
              duration: 2,
              ease: "power2.inOut",
              immediateRender: false,
            },
          );
          const scrollUpTween = gsap.to(pageCol, {
            y: 0,
            duration: 1.1,
            ease: "power3.inOut",
          });

          tl.add(scrollDownTween, 5.75).add(scrollUpTween, 7.75);
          revealPop(queryAll(".tcw-chip"), 6.2, 0.8);
          revealUp(windowEl.querySelector('[data-say="end"]'), 7.9);
          tl.call(
            () => windowEl.setAttribute("data-run", "done"),
            undefined,
            7.9,
          );
          tl.to({}, { duration: 0.6 }, 8);

          let currentState: DemoMode = "armed";
          const syncMode = (next: DemoMode) => {
            currentState = next;
            setMode(next);
          };

          tl.eventCallback("onComplete", () => syncMode("done"));

          const fadeContainers = [
            windowEl.querySelector(".tcw-log"),
            windowEl.querySelector(".tcw-panes"),
          ];

          const startPlayback = () => {
            windowEl.removeAttribute("data-paused");
            tl.play(0);
            syncMode("running");
          };

          const replayPlayback = () => {
            syncMode("running");
            gsap.to(fadeContainers, {
              autoAlpha: 0,
              duration: 0.22,
              ease: "power1.in",
              onComplete: () => {
                resetWorkspaceDom(windowEl);
                scrollDownTween.invalidate();
                scrollUpTween.invalidate();
                tl.pause(0);
                gsap.set(fadeContainers, { autoAlpha: 1 });
                tl.play(0);
              },
            });
          };

          controlRef.current = () => {
            if (currentState === "running") {
              tl.pause();
              windowEl.setAttribute("data-paused", "");
              syncMode("paused");
            } else if (currentState === "paused") {
              windowEl.removeAttribute("data-paused");
              tl.play();
              syncMode("running");
            } else if (currentState === "done") {
              replayPlayback();
            } else {
              startPlayback();
            }
          };

          ScrollTrigger.create({
            trigger: stageEl,
            start: wide ? "top 50%" : "top 52%",
            end: "bottom top",
            onToggle: (self) => {
              if (self.isActive && currentState === "armed") {
                startPlayback();
              }
            },
          });

          const handlePointerEnter = (event: PointerEvent) => {
            if (event.pointerType === "mouse" && currentState === "done") {
              replayPlayback();
            }
          };

          liftEl.addEventListener("pointerenter", handlePointerEnter);

          return () => {
            liftEl.removeEventListener("pointerenter", handlePointerEnter);
            controlRef.current = () => {};
            timelineRef.current = null;
            restoreCompletedWorkspaceDom(windowEl);
          };
        },
      );

      return () => mm.revert();
    },
    { scope: stageRef },
  );

  const buttonMeta =
    mode === "running"
      ? { label: "Pause workspace preview", icon: <PauseIcon size={13} /> }
      : mode === "paused"
        ? { label: "Resume workspace preview", icon: <PlayIcon size={13} /> }
        : mode === "done"
          ? {
              label: "Replay workspace preview",
              icon: <ReplayIcon size={13} />,
            }
          : null;

  return (
    <section className="section" aria-labelledby="workspace-title">
      <div className="wrap-wide">
        <div className="tc">
          <div className="tc-top">
            <div>
              <p className="tc-brand" data-enter="true" style={enterDelay(0)}>
                <BrandMark />
                <span>
                  <b>RowSQL</b>
                </span>
              </p>
              <h2 id="workspace-title" data-enter="true" style={enterDelay(1)}>
                Open a table, edit a row, ship the query
              </h2>
              <p data-enter="true" style={enterDelay(2)}>
                Table browsing, row editing, structure inspection, multi-tab
                SQL, visual table creation, and day-grouped history — all in one
                fast local window.
              </p>
            </div>
            <div className="tc-actions" data-enter="true" style={enterDelay(3)}>
              <a
                href={ROWSQL_RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="btn btn-light"
              >
                Download {ROWSQL_VERSION}
                <ArrowRightIcon className="arrow" size={16} />
              </a>
              <a
                href={ROWSQL_GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost"
              >
                <GitHubIcon size={16} />
                Read the code
              </a>
            </div>
          </div>
          <div className="tcw-stage" ref={stageRef}>
            <p className="sr-only">
              Animated preview of RowSQL opening a local SQLite database,
              switching to Dark mode, loading tables, previewing CREATE TABLE
              SQL, running a query, and saving the entry to History.
            </p>
            <div className="tcw-glow" aria-hidden="true" />
            <div className="tcw-flare" aria-hidden="true" />
            <div className="tcw-lift">
              <WorkspaceWindow onSelectTab={handleSelectTab} />
              {buttonMeta ? (
                <button
                  type="button"
                  className="tcw-control"
                  data-mode={mode}
                  aria-label={buttonMeta.label}
                  title={buttonMeta.label}
                  onClick={() => controlRef.current()}
                >
                  {buttonMeta.icon}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
