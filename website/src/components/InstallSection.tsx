import { useState, type CSSProperties } from "react";
import {
  MysqlGlyph,
  PostgresGlyph,
  SqliteGlyph,
  TerminalGlyph,
  WindowsGlyph,
} from "@/components/Icons";
import { InstallCommand } from "@/components/InstallCommand";
import {
  INSTALL_TABS,
  PLATFORM_TILES,
  ROWSQL_RELEASES_URL,
  type PlatformTileItem,
} from "@/data/content";
import { useTabKeys } from "@/hooks/useTabKeys";

function enterDelay(index: number): CSSProperties {
  return { "--enter-i": index } as CSSProperties;
}

function renderPlatformGlyph(icon: PlatformTileItem["icon"]) {
  switch (icon) {
    case "sqlite":
      return <SqliteGlyph />;
    case "postgres":
      return <PostgresGlyph />;
    case "mysql":
      return <MysqlGlyph />;
    case "terminal":
      return <TerminalGlyph />;
    case "windows":
      return <WindowsGlyph />;
  }
}

export function InstallSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const currentTab = INSTALL_TABS[activeIndex];
  const { onKeyDown, tabProps } = useTabKeys(
    INSTALL_TABS.length,
    activeIndex,
    setActiveIndex,
  );

  return (
    <section id="install" className="section" aria-labelledby="install-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="install-title" data-enter="true">
            Get it on your machine
          </h2>
        </div>
        <div
          className="surface install-card"
          data-enter="scale"
          style={enterDelay(3)}
        >
          <div
            className="tabs"
            role="tablist"
            aria-label="Installation methods"
            onKeyDown={onKeyDown}
          >
            {INSTALL_TABS.map((tab, index) => (
              <button
                key={tab.id}
                {...tabProps(index)}
                type="button"
                role="tab"
                id={`install-tab-${tab.id}`}
                aria-selected={activeIndex === index}
                aria-controls="install-panel"
                className="tab"
                onClick={() => setActiveIndex(index)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div
            id="install-panel"
            role="tabpanel"
            aria-labelledby={`install-tab-${currentTab.id}`}
          >
            <div key={currentTab.id} className="tab-swap">
              <p className="install-note">
                {currentTab.notePrefix}
                {currentTab.noteCode ? (
                  <code>{currentTab.noteCode}</code>
                ) : null}
                {currentTab.noteSuffix}
              </p>
              <div className="install-panel">
                {currentTab.commands.map((command) => (
                  <InstallCommand key={command} command={command} block />
                ))}
              </div>
            </div>
          </div>
        </div>
        <ul className="cells agents" data-enter="true" style={enterDelay(0)}>
          {PLATFORM_TILES.map((tile, index) => {
            const external = tile.href.startsWith("http");
            return (
              <li key={tile.name}>
                <a
                  className="agent"
                  href={tile.href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noreferrer" : undefined}
                  data-enter="true"
                  style={enterDelay(1 + index)}
                >
                  {renderPlatformGlyph(tile.icon)}
                  {tile.name}
                </a>
              </li>
            );
          })}
        </ul>
        <p className="install-requirements">
          Prebuilt downloads for macOS, Linux, and Windows live on{" "}
          <a
            className="link"
            href={ROWSQL_RELEASES_URL}
            target="_blank"
            rel="noreferrer"
          >
            GitHub Releases
          </a>
          . Release builds notify you when updates ship.
        </p>
      </div>
    </section>
  );
}
