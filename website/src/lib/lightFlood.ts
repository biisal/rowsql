import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export interface LightFloodOptions {
  hold?: number;
  phoneHold?: number;
  flood?: number;
  phoneFlood?: number;
  scrub?: number | boolean;
  focus?: "soft" | "flat";
}

interface LightFloodGeometry {
  s0: number;
  s1: number;
  s2: number;
  s3: number;
  y0: number;
  y1: number;
  sink: number;
  keyBlur: readonly [number, number, number];
  leadBlur: readonly [number, number, number];
  keyRest: number;
  night: {
    rx: number;
    ry: number;
    sigma: number;
    apexEnd: number;
  };
}

const DESKTOP_BASE: Omit<LightFloodGeometry, "s2"> = {
  s0: 0.5,
  s1: 1,
  s3: 1.15,
  y0: 0.12,
  y1: -0.12,
  sink: 0.25,
  keyBlur: [4, 2, 0.9],
  leadBlur: [6, 3.4, 1.5],
  keyRest: 0.5,
  night: { rx: 0.62, ry: 0.55, sigma: 0.1, apexEnd: 0.58 },
};

const PHONE_BASE: Omit<LightFloodGeometry, "s2"> = {
  s0: 0.6,
  s1: 1.2,
  s3: 1.3,
  y0: 0.08,
  y1: -0.17,
  sink: 0.25,
  keyBlur: [3, 1.5, 0.7],
  leadBlur: [4, 2.3, 1],
  keyRest: 0.5,
  night: { rx: 0.8, ry: 0.35, sigma: 0.09, apexEnd: 0.62 },
};

const KEY_BLUR_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.165, 0.055],
  [0.225, 0.055],
  [0.285, 0.05],
];

const LEAD_BLUR_STEPS: ReadonlyArray<readonly [number, number]> = [
  [0.53, 0.045],
  [0.565, 0.045],
  [0.6, 0.045],
];

function clampNumber(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function supportsCanvasTextBlur(): boolean {
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    return (
      Boolean(ctx) &&
      ctx !== null &&
      "letterSpacing" in ctx &&
      "fontBoundingBoxAscent" in ctx.measureText("x")
    );
  } catch {
    return false;
  }
}

function ditherImageData(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    return;
  }
  const data = imageData.data;
  let seed = 0x2f6b1d3;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha === 0 || alpha === 255) {
      continue;
    }
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const delta = ((seed >>> 0) % 3) - 1;
    if (delta === 0) {
      continue;
    }
    const nextAlpha = alpha + delta;
    if (nextAlpha <= 0 || nextAlpha >= 255) {
      continue;
    }
    for (let channel = 0; channel < 3; channel += 1) {
      const premul = Math.min(
        nextAlpha,
        Math.max(0, Math.round((data[i + channel] * alpha) / 255) + delta),
      );
      data[i + channel] = Math.min(255, Math.round((255 * premul) / nextAlpha));
    }
    data[i + 3] = nextAlpha;
  }
  ctx.putImageData(imageData, 0, 0);
}

function drawBlurredTextCanvas(
  span: HTMLElement,
  blurPx: number,
  canDraw: boolean,
): boolean {
  let canvas = span.querySelector(
    ":scope > canvas",
  ) as HTMLCanvasElement | null;
  span.classList.remove("lf-drawn");
  span.style.setProperty("--lf-blur", `blur(${blurPx}px)`);
  if (!canDraw || span.classList.contains("lf-wrap")) {
    return false;
  }
  const computed = getComputedStyle(span);
  const fontSize = parseFloat(computed.fontSize);
  const width = span.offsetWidth;
  const text = span.dataset.lfText ?? "";
  if (!fontSize || !width || !text || text.includes("\n")) {
    return false;
  }
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    span.appendChild(canvas);
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return false;
  }
  const dpr = blurPx >= 3 ? 0.75 : Math.min(2, window.devicePixelRatio || 1);
  const pad = Math.ceil(3 * blurPx) + 4;
  const canvasWidth = width + 2 * pad;
  const canvasHeight = span.offsetHeight + 2 * pad;
  canvas.width = Math.ceil(canvasWidth * dpr);
  canvas.height = Math.ceil(canvasHeight * dpr);
  canvas.style.cssText = `left:${-pad}px;top:${-pad}px;width:${canvasWidth}px;height:${canvasHeight}px`;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${computed.fontStyle} ${computed.fontWeight} ${fontSize * dpr}px ${computed.fontFamily}`;
  const letterSpacing =
    computed.letterSpacing === "normal"
      ? 0
      : parseFloat(computed.letterSpacing) * dpr;
  if ("letterSpacing" in ctx) {
    (
      ctx as CanvasRenderingContext2D & { letterSpacing: string }
    ).letterSpacing = `${letterSpacing}px`;
  }
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const metrics = ctx.measureText(text);
  const ascent = Math.round(metrics.fontBoundingBoxAscent / dpr);
  const descent = Math.round(metrics.fontBoundingBoxDescent / dpr);
  const lineHeight =
    computed.lineHeight === "normal"
      ? ascent + descent
      : parseFloat(computed.lineHeight);
  const x = pad * dpr + (width * dpr - metrics.width) / 2;
  const y =
    (pad +
      parseFloat(computed.paddingTop || "0") +
      Math.floor((lineHeight - (ascent + descent)) / 2) +
      ascent) *
    dpr;
  const offset = canvas.width + 64;
  ctx.fillStyle = computed.color;
  if (blurPx > 0) {
    ctx.shadowColor = computed.color;
    ctx.shadowBlur = 2 * blurPx * dpr;
    ctx.shadowOffsetX = offset;
  }
  ctx.fillText(text, blurPx > 0 ? x - offset : x, y);
  span.classList.add("lf-drawn");
  return true;
}

function drawSunCanvases(sunEl: HTMLElement): boolean {
  sunEl.classList.remove("lf-sun--drawn");
  const width = sunEl.offsetWidth;
  const height = sunEl.offsetHeight;
  if (!width || !height) {
    return false;
  }
  const canvases: HTMLCanvasElement[] = [];
  for (const part of ["halo", "core"] as const) {
    const layer = sunEl.querySelector(`.lf-${part}`) as HTMLElement | null;
    if (!layer) {
      return false;
    }
    let canvas = sunEl.querySelector(
      `canvas.lf-${part}-tex`,
    ) as HTMLCanvasElement | null;
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = `lf-${part}-tex`;
      sunEl.appendChild(canvas);
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return false;
    }
    const computed = getComputedStyle(layer);
    const blurMatch = computed.filter.match(/blur\(([\d.]+)px\)/);
    const blurPx = parseFloat(blurMatch?.[1] ?? "0");
    const pad = Math.ceil(3.5 * blurPx);
    const totalW = width + 2 * pad;
    const totalH = height + 2 * pad;
    const scale = Math.min(0.5, 1400 / totalW);
    const toPct = (v: number, total: number) =>
      `${((v / total) * 100).toFixed(4)}%`;
    canvas.style.cssText = `inset:auto;left:${toPct(-pad, width)};top:${toPct(-pad, height)};width:${toPct(totalW, width)};height:${toPct(totalH, height)}`;
    canvas.width = Math.round(totalW * scale);
    canvas.height = Math.round(totalH * scale);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const offset = 4 * canvas.width;
    ctx.shadowColor = computed.backgroundColor;
    ctx.shadowBlur = 2 * blurPx * scale;
    ctx.shadowOffsetX = offset;
    ctx.fillStyle = computed.backgroundColor;
    ctx.beginPath();
    ctx.ellipse(
      (pad + layer.offsetLeft + layer.offsetWidth / 2) * scale - offset,
      (pad + layer.offsetTop + layer.offsetHeight / 2) * scale,
      (layer.offsetWidth / 2) * scale,
      (layer.offsetHeight / 2) * scale,
      0,
      0,
      2 * Math.PI,
    );
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ditherImageData(ctx, canvas.width, canvas.height);
    canvases.push(canvas);
  }
  sunEl.append(...canvases);
  sunEl.classList.add("lf-sun--drawn");
  return true;
}

function drawNightCanvas(
  nightEl: HTMLElement,
  config: LightFloodGeometry["night"],
): boolean {
  nightEl.classList.remove("lf-night--drawn");
  const width = nightEl.offsetWidth;
  const height = nightEl.offsetHeight;
  const halfH = height / 2;
  const fill = nightEl.querySelector(".lf-night__fill") as HTMLElement | null;
  if (!width || !height || !fill) {
    return false;
  }
  let canvas = nightEl.querySelector(
    "canvas.lf-night-tex",
  ) as HTMLCanvasElement | null;
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "lf-night-tex";
    nightEl.appendChild(canvas);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return false;
  }
  const scale = Math.min(0.5, 1000 / width);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const rx = config.rx * width * scale;
  const ry = config.ry * halfH * scale;
  const cx = (width / 2) * scale;
  const cy = 1.2 * halfH * scale + ry;
  const bottom = canvas.height + 4 * config.sigma * halfH * scale;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = getComputedStyle(fill).backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "destination-out";
  const offset = 4 * canvas.width;
  ctx.shadowColor = "#000000";
  ctx.shadowBlur = 2 * config.sigma * halfH * scale;
  ctx.shadowOffsetX = offset;
  ctx.fillStyle = "#000000";
  const angle = Math.acos(Math.min(1, cx / rx));
  const yEdge = cy - ry * Math.sin(angle);
  const margin = canvas.width + 8 * config.sigma * halfH * scale;
  ctx.beginPath();
  ctx.moveTo(-margin - offset, yEdge);
  ctx.lineTo(-offset, yEdge);
  ctx.ellipse(cx - offset, cy, rx, ry, 0, Math.PI + angle, 2 * Math.PI - angle);
  ctx.lineTo(canvas.width + margin - offset, yEdge);
  ctx.lineTo(canvas.width + margin - offset, bottom);
  ctx.lineTo(-margin - offset, bottom);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ditherImageData(ctx, canvas.width, canvas.height);
  nightEl.classList.add("lf-night--drawn");
  return true;
}

function buildSoftBlurLayers(
  stage: HTMLElement,
  headline: HTMLElement,
  lead: HTMLElement,
  key: HTMLElement,
): {
  softLeads: HTMLElement[];
  softKeys: HTMLElement[];
  created: HTMLElement[];
} {
  const existing = [...stage.querySelectorAll(":scope > .lf-soft")];
  for (const extra of existing.slice(3)) {
    extra.remove();
  }
  const createClone = (source: HTMLElement) => {
    const clone = document.createElement("span");
    clone.className = source.className;
    clone.dataset.lfText = (source.innerText || source.textContent || "")
      .replace(/[ \t\r]+/g, " ")
      .replace(/ ?\n ?/g, "\n")
      .trim();
    return clone;
  };
  const softLeads: HTMLElement[] = [];
  const softKeys: HTMLElement[] = [];
  const created: HTMLElement[] = [];
  for (let i = 0; i < 3; i += 1) {
    let layer = existing[i] as HTMLElement | undefined;
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "lf-soft";
      layer.setAttribute("aria-hidden", "true");
      created.push(layer);
    }
    stage.insertBefore(layer, headline);
    const leadClone = createClone(lead);
    const keyClone = createClone(key);
    layer.replaceChildren(leadClone, keyClone);
    softLeads.push(leadClone);
    softKeys.push(keyClone);
  }
  return { softLeads, softKeys, created };
}

export function mountLightFloodScene(
  root: HTMLElement,
  options: LightFloodOptions = {},
): () => void {
  const stage = root.querySelector(
    ":scope > .scene-stage",
  ) as HTMLElement | null;
  const headline = root.querySelector(".lf-line") as HTMLElement | null;
  const lead = headline?.querySelector(".lf-lead") as HTMLElement | null;
  const key = headline?.querySelector(".lf-key") as HTMLElement | null;
  if (!stage || !headline || !lead || !key) {
    return () => {};
  }

  const canDrawText = supportsCanvasTextBlur();
  const useSoftFocus =
    options.focus !== "flat" && (navigator.hardwareConcurrency || 8) > 4;
  const { softLeads, softKeys, created } = useSoftFocus
    ? buildSoftBlurLayers(stage, headline, lead, key)
    : { softLeads: [], softKeys: [], created: [] };

  stage.style.setProperty(
    "--lf-lead-n",
    String(Math.max(1, (lead.textContent ?? "").trim().length)),
  );
  stage.style.setProperty(
    "--lf-key-n",
    String(Math.max(1, (key.textContent ?? "").trim().length)),
  );

  let activeBlur: {
    key: readonly [number, number, number];
    lead: readonly [number, number, number];
  } | null = null;
  let lastWidth = -1;
  let lastSizes = "";
  let lastTop = NaN;
  let lastInnerWidth = window.innerWidth;
  let debounceTimer = 0;
  let refreshTimer = 0;

  const paintSoftLayers = () => {
    if (!activeBlur || !root.classList.contains("is-live")) {
      return;
    }
    softKeys.forEach((span, idx) =>
      drawBlurredTextCanvas(span, activeBlur!.key[idx], canDrawText),
    );
    softLeads.forEach((span, idx) =>
      drawBlurredTextCanvas(span, activeBlur!.lead[idx], canDrawText),
    );
  };

  const fitHeadlineLines = (): boolean => {
    lastWidth = stage.clientWidth;
    const entries: Array<[HTMLElement, HTMLElement[], string]> = [
      [lead, softLeads, "--lf-lead-fit"],
      [key, softKeys, "--lf-key-fit"],
    ];
    for (const [el, , cssVar] of entries) {
      el.classList.remove("lf-wrap");
      stage.style.setProperty(cssVar, "100vw");
    }
    const measured = entries.map(([el]) => {
      const size = parseFloat(getComputedStyle(el).fontSize);
      const clientW = el.clientWidth;
      const scrollW = el.scrollWidth;
      return {
        size,
        most: scrollW > clientW + 1 ? (clientW / scrollW) * size * 0.94 : size,
      };
    });
    const minSize = Math.min(36, 0.09 * lastWidth);
    let leadTarget = Math.max(minSize, measured[0].most);
    let keyTarget = Math.max(minSize, measured[1].most);
    if (keyTarget < 1.15 * leadTarget) {
      leadTarget = Math.max(minSize, Math.min(leadTarget, keyTarget / 1.15));
    }
    if (keyTarget < 1.15 * leadTarget) {
      keyTarget = 1.15 * leadTarget;
    }
    const targets = [leadTarget, keyTarget];
    entries.forEach(([el, clones, cssVar], idx) => {
      const target = targets[idx];
      if (target < measured[idx].size - 0.01) {
        stage.style.setProperty(cssVar, `${target.toFixed(2)}px`);
      }
      const shouldWrap = target > measured[idx].most + 0.01;
      el.classList.toggle("lf-wrap", shouldWrap);
      clones.forEach((clone) => clone.classList.toggle("lf-wrap", shouldWrap));
    });
    paintSoftLayers();
    const prev = lastSizes;
    lastSizes = `${leadTarget.toFixed(1)}/${keyTarget.toFixed(1)}`;
    return prev !== "" && prev !== lastSizes;
  };

  fitHeadlineLines();

  const scheduleRefresh = () => {
    if (!root.classList.contains("is-live")) {
      return;
    }
    window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
  };

  const handleResize = () => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      if (
        stage.clientWidth !== lastWidth &&
        fitHeadlineLines() &&
        window.innerWidth === lastInnerWidth
      ) {
        scheduleRefresh();
      }
    }, 100);
  };

  const handleFontsLoaded = () => {
    const top = root.getBoundingClientRect().top + window.scrollY;
    if (fitHeadlineLines() || Math.abs(top - lastTop) > 1) {
      scheduleRefresh();
    }
  };

  const handleRefreshInit = () => {
    window.clearTimeout(refreshTimer);
    window.clearTimeout(debounceTimer);
    if (stage.clientWidth !== lastWidth) {
      fitHeadlineLines();
    }
  };

  const handleRefresh = () => {
    lastTop = root.getBoundingClientRect().top + window.scrollY;
    lastInnerWidth = window.innerWidth;
  };

  ScrollTrigger.config({ ignoreMobileResize: true });
  ScrollTrigger.addEventListener("refreshInit", handleRefreshInit);
  ScrollTrigger.addEventListener("refresh", handleRefresh);

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(stage);
  } else {
    window.addEventListener("resize", handleResize);
  }

  if (document.fonts) {
    document.fonts.ready.then(handleFontsLoaded);
    document.fonts.addEventListener?.("loadingdone", handleFontsLoaded);
  }

  const hold = clampNumber(options.hold, 2.3, 2, 4);
  const phoneHold = clampNumber(options.phoneHold, 2, 2, 4);
  const desktopGeometry: LightFloodGeometry = {
    ...DESKTOP_BASE,
    s2: clampNumber(options.flood, 3, 2.4, 3.6),
  };
  const phoneGeometry: LightFloodGeometry = {
    ...PHONE_BASE,
    s2: clampNumber(options.phoneFlood, 3.6, 2.4, 4.2),
  };

  const resolveScrub = (): number | boolean => {
    if (typeof options.scrub === "boolean") {
      return options.scrub;
    }
    if (typeof options.scrub === "number") {
      return clampNumber(options.scrub, 0.6, 0, 2);
    }
    return document.documentElement.classList.contains("is-smooth")
      ? true
      : 0.6;
  };

  const mm = gsap.matchMedia();
  mm.add(
    {
      motion: "(prefers-reduced-motion: no-preference)",
      phone: "(max-width: 767px)",
    },
    (context) => {
      const motion = Boolean(context.conditions?.motion);
      const isPhone = Boolean(context.conditions?.phone);
      if (!motion) {
        root.classList.remove("is-live");
        root.classList.add("is-rest");
        root.style.removeProperty("--hold");
        return () => {
          root.classList.remove("is-rest");
        };
      }

      const geometry = isPhone ? phoneGeometry : desktopGeometry;
      const activeHold = isPhone ? phoneHold : hold;
      root.classList.remove("is-rest");
      root.classList.add("is-live");
      root.style.setProperty("--hold", String(activeHold));

      const sun = stage.querySelector(".lf-sun") as HTMLElement | null;
      const night = stage.querySelector(".lf-night") as HTMLElement | null;
      const coreGround = stage.querySelector(
        ".lf-ground--core",
      ) as HTMLElement | null;
      const nightGround = stage.querySelector(
        ".lf-ground--night",
      ) as HTMLElement | null;
      if (!sun || !night || !coreGround || !nightGround) {
        return () => {
          root.classList.remove("is-live");
          root.style.removeProperty("--hold");
        };
      }

      const haloTarget = drawSunCanvases(sun)
        ? sun.querySelector("canvas.lf-halo-tex")
        : sun.querySelector(".lf-halo");
      const nightDrawn = drawNightCanvas(night, geometry.night);
      const nightCurve = nightDrawn
        ? geometry.night.ry *
          (1 - Math.sqrt(Math.max(0, 1 - (0.5 / geometry.night.rx) ** 2)))
        : 0;

      const lastStage = { w: stage.clientWidth, h: stage.clientHeight };
      ScrollTrigger.create({
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        onRefreshInit: () => {
          const w = stage.clientWidth;
          const h = stage.clientHeight;
          if (
            !w ||
            !h ||
            !lastStage.w ||
            !lastStage.h ||
            (Math.abs(w / lastStage.w - 1) < 0.15 &&
              Math.abs(h / lastStage.h - 1) < 0.15)
          ) {
            return;
          }
          drawSunCanvases(sun);
          drawNightCanvas(night, geometry.night);
          lastStage.w = w;
          lastStage.h = h;
        },
      });

      const getStageHeight = () => stage.clientHeight;

      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: "bottom bottom",
          scrub: resolveScrub(),
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            root.style.setProperty("--p", self.progress.toFixed(4));
          },
        },
      });

      gsap.set(sun, {
        xPercent: -50,
        yPercent: -50,
        transformOrigin: "50% 50%",
      });

      timeline
        .fromTo(
          sun,
          { scale: geometry.s0 },
          { scale: geometry.s1, duration: 0.24, ease: "power1.out" },
          0,
        )
        .fromTo(
          sun,
          { y: () => geometry.y0 * getStageHeight() },
          {
            y: () => geometry.y1 * getStageHeight(),
            duration: 0.3,
            ease: "power1.out",
          },
          0,
        );

      const crossFadeStep = (
        enterEl: HTMLElement,
        leaveEl: HTMLElement,
        [start, duration]: readonly [number, number],
      ) => {
        timeline
          .fromTo(
            enterEl,
            { opacity: 0.02 },
            {
              opacity: 1,
              duration: 0.6 * duration,
              ease: "sine.inOut",
              immediateRender: false,
            },
            start,
          )
          .fromTo(
            leaveEl,
            { opacity: 1 },
            {
              opacity: 0,
              duration: 0.6 * duration,
              ease: "sine.inOut",
              immediateRender: false,
            },
            start + 0.4 * duration,
          );
      };

      if (useSoftFocus && softKeys.length === 3 && softLeads.length === 3) {
        activeBlur = { key: geometry.keyBlur, lead: geometry.leadBlur };
        paintSoftLayers();
        softKeys.forEach((span, idx) =>
          gsap.set(span, { opacity: idx === 0 ? 1 : 0.02 }),
        );
        softLeads.forEach((span) => gsap.set(span, { opacity: 0.02 }));
        gsap.set(key, { opacity: 0.02 });
        timeline.fromTo(
          softKeys,
          { scale: 1.05 },
          { scale: 1, duration: 0.125, ease: "sine.out", force3D: false },
          0.16,
        );
        const keySequence = [...softKeys, key];
        KEY_BLUR_STEPS.forEach((step, idx) =>
          crossFadeStep(keySequence[idx + 1], keySequence[idx], step),
        );
      }

      timeline
        .fromTo(
          sun,
          { scale: geometry.s1 },
          {
            scale: geometry.s2,
            duration: 0.18,
            ease: "power2.in",
            immediateRender: false,
          },
          0.24,
        )
        .fromTo(
          coreGround,
          { opacity: 0 },
          { opacity: 1, duration: 0.12, immediateRender: false },
          0.3,
        );

      if (useSoftFocus && softLeads.length === 3) {
        const leadSequence = [lead, ...softLeads.slice().reverse()];
        LEAD_BLUR_STEPS.forEach((step, idx) =>
          crossFadeStep(leadSequence[idx + 1], leadSequence[idx], step),
        );
        timeline.fromTo(
          softLeads[0],
          { opacity: 1 },
          {
            opacity: 0,
            duration: 0.12,
            ease: "sine.in",
            immediateRender: false,
          },
          0.63,
        );
      } else {
        timeline.fromTo(
          lead,
          { opacity: 1 },
          {
            opacity: 0,
            duration: 0.14,
            ease: "sine.in",
            immediateRender: false,
          },
          0.6,
        );
      }

      timeline
        .fromTo(
          [lead, ...softLeads],
          { scale: 1, y: 0 },
          {
            scale: 0.95,
            y: () => -0.03 * getStageHeight(),
            duration: 0.22,
            ease: "sine.in",
            immediateRender: false,
            force3D: false,
          },
          0.52,
        )
        .fromTo(
          night,
          {
            y: () =>
              -(1.2 + nightCurve + 3.5 * geometry.night.sigma) *
              getStageHeight(),
          },
          {
            y: () => (geometry.night.apexEnd - 1.2) * getStageHeight(),
            duration: 0.3,
            ease: "power1.inOut",
          },
          0.54,
        );

      if (haloTarget) {
        timeline.fromTo(
          haloTarget,
          { opacity: 1 },
          { opacity: 0, duration: 0.14, immediateRender: false },
          0.56,
        );
      }

      timeline
        .fromTo(
          nightGround,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.18,
            ease: "sine.inOut",
            immediateRender: false,
          },
          0.62,
        )
        .fromTo(
          sun,
          { scale: geometry.s2 },
          {
            scale: geometry.s3,
            duration: 0.28,
            ease: "power1.inOut",
            immediateRender: false,
          },
          0.64,
        )
        .fromTo(
          sun,
          { y: () => geometry.y1 * getStageHeight() },
          {
            y: () => geometry.sink * getStageHeight(),
            duration: 0.32,
            ease: "power1.in",
            immediateRender: false,
          },
          0.64,
        )
        .fromTo(
          key,
          { y: 0 },
          {
            y: () =>
              Math.round(
                getStageHeight() * geometry.keyRest -
                  (headline.offsetTop + key.offsetTop + key.offsetHeight / 2),
              ),
            duration: 0.16,
            ease: "sine.inOut",
            immediateRender: false,
            force3D: false,
          },
          0.74,
        )
        .fromTo(
          sun,
          { opacity: 1 },
          {
            opacity: 0,
            duration: 0.12,
            ease: "sine.inOut",
            immediateRender: false,
          },
          0.84,
        )
        .set(night, { opacity: 0 }, 0.96);

      if (timeline.duration() < 1) {
        timeline.to(
          {},
          { duration: 1 - timeline.duration() },
          timeline.duration(),
        );
      }

      return () => {
        activeBlur = null;
        root.classList.remove("is-live");
        root.style.removeProperty("--hold");
        root.style.removeProperty("--p");
      };
    },
  );

  return () => {
    window.clearTimeout(refreshTimer);
    window.clearTimeout(debounceTimer);
    mm.revert();
    resizeObserver?.disconnect();
    window.removeEventListener("resize", handleResize);
    ScrollTrigger.removeEventListener("refreshInit", handleRefreshInit);
    ScrollTrigger.removeEventListener("refresh", handleRefresh);
    document.fonts?.removeEventListener?.("loadingdone", handleFontsLoaded);
    created.forEach((node) => node.remove());
  };
}
