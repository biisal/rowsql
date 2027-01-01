import type { CSSProperties } from "react";
import { ArrowRightIcon, BrandMark } from "@/components/Icons";
import { HeroMotion } from "@/components/HeroMotion";
import { HeroWorkTabs } from "@/components/HeroWorkTabs";
import { InstallCommand } from "@/components/InstallCommand";
import { ROWSQL_INSTALL_COMMAND, ROWSQL_VERSION } from "@/data/content";

const FIRST_LINE_WORDS = ["The", "open", "source", "GUI"];
const SECOND_LINE_WORDS = ["for", "your", "SQL", "data"];

function renderWordStyle(line: number, wordIndex: number): CSSProperties {
  return {
    "--l": line,
    "--w": wordIndex,
  } as CSSProperties;
}

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-top" data-hero="true">
        <div className="hero-glow" aria-hidden="true">
          <div className="hero-veil" />
          <div className="hero-sun">
            <div className="hero-sun-core" />
          </div>
        </div>
        <div className="hero-copy">
          <a href="#install" className="hero-pill">
            <BrandMark />
            <span>
              <b>{ROWSQL_VERSION}</b> · PostgreSQL, MySQL &amp; SQLite · Free
              &amp; MIT
            </span>
            <ArrowRightIcon className="arrow" size={14} />
          </a>
          <h1 id="hero-title" className="hero-title">
            <span className="hero-title-line">
              {FIRST_LINE_WORDS.map((word, index) => (
                <span key={word}>
                  {index > 0 ? " " : null}
                  <span className="hero-word">
                    <span style={renderWordStyle(0, index)}>{word}</span>
                  </span>
                </span>
              ))}
            </span>
            <span className="hero-title-line">
              {SECOND_LINE_WORDS.map((word, index) => (
                <span key={word}>
                  {index > 0 ? " " : null}
                  <span className="hero-word">
                    <span
                      style={renderWordStyle(
                        1,
                        FIRST_LINE_WORDS.length + index,
                      )}
                    >
                      {word}
                    </span>
                  </span>
                </span>
              ))}
            </span>
          </h1>
          <p>
            PostgreSQL, MySQL, and SQLite on macOS, Linux, and Windows — free
            forever under MIT. Browse tables, edit rows, preview DDL, and run
            SQL without paying an invoice or creating an account.
          </p>
          <div className="hero-actions">
            <InstallCommand command={ROWSQL_INSTALL_COMMAND} />
            <a href="#install" className="btn btn-light">
              Get it on your machine
              <ArrowRightIcon className="arrow" size={16} />
            </a>
          </div>
        </div>
      </div>
      <HeroWorkTabs />
      <HeroMotion />
    </section>
  );
}
