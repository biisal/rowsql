type TimelineWithTrigger = gsap.core.Timeline & {
  scrollTrigger?: ScrollTrigger;
};

type MatchMediaContext = gsap.Context;

function isSmoothScrollEnabled(): boolean {
  return document.documentElement.classList.contains("is-smooth");
}

export function attachScrubbedTimeline(
  context: MatchMediaContext,
  fallbackScrub: number,
  buildTimeline: (scrub: number | boolean) => TimelineWithTrigger,
): () => void {
  let smooth = isSmoothScrollEnabled();
  let timeline = buildTimeline(smooth ? true : fallbackScrub);

  const handleStageReady = () => {
    const nextSmooth = isSmoothScrollEnabled();
    if (nextSmooth === smooth) {
      return;
    }
    smooth = nextSmooth;
    context.add(() => {
      timeline.scrollTrigger?.kill();
      timeline.kill();
      timeline = buildTimeline(smooth ? true : fallbackScrub);
    });
  };

  window.addEventListener("stage:ready", handleStageReady);
  return () => {
    window.removeEventListener("stage:ready", handleStageReady);
  };
}
