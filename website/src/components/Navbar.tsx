import { useEffect, useRef, useState } from "react";
import { ArrowUpRightIcon, BrandMark, GitHubIcon } from "@/components/Icons";
import { NAV_LINKS, ROWSQL_GITHUB_URL, ROWSQL_VERSION } from "@/data/content";

export function Navbar() {
  const [onLight, setOnLight] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tucked, setTucked] = useState(false);
  const menuOpenRef = useRef(false);
  const navRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const navEl = navRef.current;
    const heroEl = document.querySelector("[data-hero]") as HTMLElement | null;
    const lightEl = document.querySelector(
      "[data-hero-light]",
    ) as HTMLElement | null;
    if (!navEl || !heroEl) {
      return;
    }

    let rafId = 0;
    const updateTone = () => {
      rafId = 0;
      const bottom = navEl.getBoundingClientRect().bottom;
      const threshold = lightEl
        ? lightEl.getBoundingClientRect().top - 8
        : heroEl.getBoundingClientRect().top +
          heroEl.offsetHeight * 0.8 -
          navEl.offsetHeight / 2;
      setOnLight(threshold < bottom);
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateTone);
      }
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) {
      return;
    }
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastScrollY = window.scrollY;
    let rafId = 0;

    const updateTuck = () => {
      rafId = 0;
      const currentY = window.scrollY;
      const delta = currentY - lastScrollY;
      if (Math.abs(delta) < 6) {
        return;
      }
      lastScrollY = currentY;
      const heroBoundEl =
        document.querySelector("[data-hero-light]") ??
        document.querySelector("[data-hero]");
      const thresholdY = heroBoundEl
        ? heroBoundEl.getBoundingClientRect().bottom + window.scrollY
        : 240;
      const shouldTuck =
        !reducedQuery.matches &&
        !menuOpenRef.current &&
        !navEl.querySelector(":focus-visible") &&
        currentY >= thresholdY &&
        delta > 0;
      setTucked(shouldTuck);
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateTuck);
      }
    };

    const handleMotionChange = () => {
      if (reducedQuery.matches) {
        setTucked(false);
      }
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    reducedQuery.addEventListener("change", handleMotionChange);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      reducedQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  useEffect(() => {
    menuOpenRef.current = menuOpen;
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className={`nav${onLight || menuOpen ? " on-light" : ""}`}
      data-tucked={tucked && !menuOpen}
      onFocus={() => setTucked(false)}
      onBlur={(event) => {
        if (
          menuOpen &&
          !navRef.current?.contains(event.relatedTarget as Node)
        ) {
          setMenuOpen(false);
        }
      }}
    >
      <a
        href="#top"
        className="nav-logo"
        aria-label="RowSQL home"
        onClick={() => setMenuOpen(false)}
      >
        <BrandMark />
        RowSQL
      </a>
      <div className="nav-links">
        {NAV_LINKS.map((link) => (
          <a key={link.href} href={link.href}>
            {link.label}
          </a>
        ))}
      </div>
      <div className="nav-end">
        <a
          href={ROWSQL_GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className="nav-gh"
        >
          <GitHubIcon size={15} />
          <span className="sr-only">RowSQL on GitHub, version </span>
          <span className="nav-stars">{ROWSQL_VERSION}</span>
        </a>
        <button
          ref={menuButtonRef}
          type="button"
          className="nav-menu-btn"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="nav-panel"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true" />
        </button>
      </div>
      <div
        id="nav-panel"
        className="nav-panel"
        data-open={menuOpen}
        inert={!menuOpen}
      >
        {NAV_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={() => setMenuOpen(false)}
          >
            {link.label}
          </a>
        ))}
        <a
          href={ROWSQL_GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          onClick={() => setMenuOpen(false)}
        >
          GitHub
          <ArrowUpRightIcon size={15} className="opacity-50" />
        </a>
      </div>
    </nav>
  );
}
