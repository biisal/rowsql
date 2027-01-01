import type { CSSProperties } from "react";
import { GitHubIcon, LayersGlyph, ShieldGlyph } from "@/components/Icons";
import {
  KEYBOARD_SHORTCUTS,
  ROWSQL_GITHUB_URL,
  TECH_PILLARS,
  type TechPillarItem,
} from "@/data/content";

function enterDelay(index: number): CSSProperties {
  return { "--enter-i": index } as CSSProperties;
}

function renderPillarGlyph(icon: TechPillarItem["icon"]) {
  return icon === "shield" ? <ShieldGlyph /> : <LayersGlyph />;
}

export function CommunitySection() {
  return (
    <section
      id="open-source"
      className="section"
      aria-labelledby="support-title"
    >
      <div className="wrap">
        <div className="section-head">
          <h2 id="support-title" data-enter="true">
            You don’t have to trust us
          </h2>
          <p data-enter="true" style={enterDelay(2)}>
            Every line of RowSQL is open source under MIT. Read the code, file
            an issue, or open a pull request on GitHub.
          </p>
          <div className="support-cta" data-enter="true" style={enterDelay(3)}>
            <a
              href={ROWSQL_GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="btn btn-dark"
            >
              <GitHubIcon size={16} />
              Read the code on GitHub
            </a>
          </div>
        </div>
        <div className="surface wall" data-enter="true" style={enterDelay(0)}>
          <div className="wall-head" data-enter="fade" style={enterDelay(1)}>
            <h3>
              Keep your hands on the keyboard{" "}
              <span>({KEYBOARD_SHORTCUTS.length})</span>
            </h3>
          </div>
          <ul>
            {KEYBOARD_SHORTCUTS.map((shortcut, index) => (
              <li
                key={shortcut.keys}
                data-enter="true"
                style={enterDelay(2 + Math.floor(index / 3))}
              >
                <span className="kbd-pill">
                  <kbd className="kbd-cap">{shortcut.keys}</kbd>
                  <span>{shortcut.action}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <h3 className="friends-label" data-enter="true" style={enterDelay(0)}>
          Why developers switch
        </h3>
        <div className="cells friends" data-enter="true" style={enterDelay(1)}>
          {TECH_PILLARS.map((pillar, index) => (
            <div key={pillar.title} className="friend">
              <a
                href={pillar.href}
                target="_blank"
                rel="noreferrer"
                className="friend-top"
                data-enter="true"
                style={enterDelay(2 + index)}
              >
                <span className="friend-glyph">
                  {renderPillarGlyph(pillar.icon)}
                </span>
                {pillar.title}
              </a>
              <span
                className="friend-meta"
                data-enter="fade"
                style={enterDelay(3 + index)}
              >
                {pillar.badge}
              </span>
              <p data-enter="true" style={enterDelay(4 + index)}>
                {pillar.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
