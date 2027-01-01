import type { CSSProperties } from "react";
import {
  ArrowUpRightIcon,
  BinaryGlyph,
  MysqlGlyph,
  PostgresGlyph,
  ShieldGlyph,
  SqliteGlyph,
} from "@/components/Icons";
import {
  ARCHITECTURE_CARDS,
  ROWSQL_RELEASES_URL,
  ROWSQL_VERSION,
  type EngineCardItem,
} from "@/data/content";

function enterDelay(index: number): CSSProperties {
  return { "--enter-i": index } as CSSProperties;
}

function renderEngineGlyph(icon: EngineCardItem["icon"]) {
  switch (icon) {
    case "binary":
      return <BinaryGlyph />;
    case "sqlite":
      return <SqliteGlyph />;
    case "postgres":
      return <PostgresGlyph />;
    case "mysql":
      return <MysqlGlyph />;
    case "shield":
      return <ShieldGlyph />;
  }
}

export function ArchitectureBoard() {
  return (
    <section
      id="architecture"
      className="sponsors"
      aria-labelledby="architecture-label"
    >
      <div className="wrap">
        <h2
          className="sponsors-label"
          id="architecture-label"
          data-enter="true"
          style={enterDelay(0)}
        >
          Everything you need, $0 forever
        </h2>
        <ul
          className="cells sponsor-board"
          data-enter="true"
          style={{ ...enterDelay(1), "--sponsor-cols": 4 } as CSSProperties}
        >
          {ARCHITECTURE_CARDS.map((card, index) => (
            <li
              key={card.id}
              className={card.lead ? "lead" : undefined}
              style={
                !card.lead ? ({ "--tab-span": 3 } as CSSProperties) : undefined
              }
            >
              <a
                className="sponsor"
                href={card.href}
                target={card.href.startsWith("http") ? "_blank" : undefined}
                rel={card.href.startsWith("http") ? "noreferrer" : undefined}
                data-enter="true"
                style={enterDelay(2 + index)}
              >
                <span className="sponsor-glyph">
                  {renderEngineGlyph(card.icon)}
                </span>
                <span className="sponsor-name">{card.name}</span>
                <span className="sponsor-desc">{card.description}</span>
                <ArrowUpRightIcon className="sponsor-arrow" size={14} />
              </a>
            </li>
          ))}
        </ul>
        <div className="hang">
          <a href={ROWSQL_RELEASES_URL} target="_blank" rel="noreferrer">
            <svg
              className="sponsor-tab-edge"
              aria-hidden="true"
              viewBox="0 0 280 44"
              preserveAspectRatio="none"
            >
              <path
                vectorEffect="non-scaling-stroke"
                d="M0 1.5 Q12 1.5 12 13 V29 Q12 43 26 43 H254 Q268 43 268 29 V13 Q268 1.5 280 1.5"
              />
            </svg>
            macOS, Linux &amp; Windows · <b>Download {ROWSQL_VERSION}</b>
          </a>
        </div>
        <p className="sponsors-inquiry">
          No Electron. No accounts. No telemetry.
        </p>
      </div>
    </section>
  );
}
