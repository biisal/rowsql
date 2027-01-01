import { useState, type CSSProperties } from "react";
import { SwitchIcon } from "@/components/Icons";
import { THEME_PAIRS } from "@/data/content";

export function ThemeComparison() {
  const [view, setView] = useState<"browser" | "editor">("browser");
  const pair = THEME_PAIRS[view];

  const toggleView = () => {
    setView((current) => (current === "browser" ? "editor" : "browser"));
  };

  return (
    <section
      id="themes"
      className="section example"
      aria-labelledby="themes-title"
    >
      <div className="wrap">
        <div className="section-head">
          <h2 id="themes-title" data-enter="true">
            Two themes, zero eye strain
          </h2>
          <p data-enter="true" style={{ "--enter-i": 1 } as CSSProperties}>
            Calm monochrome light and dark themes — across every grid,
            inspector, and SQL tab
          </p>
        </div>
      </div>
      <div className="wrap-wide">
        <div className="ex-prompt">
          <h3>One click in the status bar</h3>
          <p>
            Start with <code>rowsql</code> and toggle between Light and Dark
            mode whenever the room changes. Syntax highlighting, table striping,
            and dialogs switch together without losing your open tabs.
          </p>
        </div>
        <div className="ex-fork" aria-hidden="true" />
        <div className="ex-builds">
          <figure className="ex-build is-without">
            <figcaption>Light · {pair.label}</figcaption>
            <div className="ex-screen">
              <div className="ex-frame">
                <img
                  src={THEME_PAIRS.browser.lightSrc}
                  alt={THEME_PAIRS.browser.lightAlt}
                  style={{ opacity: view === "browser" ? 1 : 0 }}
                  loading="lazy"
                  width={1440}
                  height={900}
                />
                <img
                  src={THEME_PAIRS.editor.lightSrc}
                  alt={THEME_PAIRS.editor.lightAlt}
                  style={{ opacity: view === "editor" ? 1 : 0 }}
                  loading="lazy"
                  width={1440}
                  height={900}
                />
                <button
                  type="button"
                  className="ex-play"
                  onClick={toggleView}
                  aria-label={pair.nextLabel}
                >
                  <SwitchIcon size={13} />
                  {pair.nextLabel}
                </button>
              </div>
            </div>
          </figure>
          <figure className="ex-build is-with">
            <figcaption>Dark · {pair.label}</figcaption>
            <div className="ex-screen">
              <div className="ex-frame">
                <img
                  src={THEME_PAIRS.browser.darkSrc}
                  alt={THEME_PAIRS.browser.darkAlt}
                  style={{ opacity: view === "browser" ? 1 : 0 }}
                  loading="lazy"
                  width={1440}
                  height={900}
                />
                <img
                  src={THEME_PAIRS.editor.darkSrc}
                  alt={THEME_PAIRS.editor.darkAlt}
                  style={{ opacity: view === "editor" ? 1 : 0 }}
                  loading="lazy"
                  width={1440}
                  height={900}
                />
                <button
                  type="button"
                  className="ex-play"
                  onClick={toggleView}
                  aria-label={pair.nextLabel}
                >
                  <SwitchIcon size={13} />
                  {pair.nextLabel}
                </button>
              </div>
            </div>
          </figure>
        </div>
      </div>
    </section>
  );
}
