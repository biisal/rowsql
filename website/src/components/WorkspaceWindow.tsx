import { memo } from "react";
import {
  CheckIcon,
  CodeGlyph,
  DiffGlyph,
  FileGlyph,
  GlobeGlyph,
  HistoryGlyph,
  RefreshGlyph,
  SettingsGlyph,
  SpinnerIcon,
  TableGlyph,
} from "@/components/Icons";
import {
  WORKSPACE_DDL_LINES,
  WORKSPACE_DIFF_FILES,
  WORKSPACE_SCREENS,
  WORKSPACE_STEPS,
  WORKSPACE_TABLES,
} from "@/data/content";

interface WorkspaceWindowProps {
  onSelectTab: (tab: "browser" | "diff") => void;
}

export const WorkspaceWindow = memo(function WorkspaceWindow({
  onSelectTab,
}: WorkspaceWindowProps) {
  return (
    <div className="tcw" aria-hidden="true">
      <aside className="tcw-rail">
        <div className="tcw-lights">
          <i />
          <i />
          <i />
        </div>
        <div className="tcw-nav">
          <span className="tcw-item">
            <TableGlyph size={14} />
            Overview
          </span>
          <span className="tcw-item">
            <CodeGlyph size={14} />
            SQL Editor
          </span>
          <span className="tcw-item">
            <HistoryGlyph size={14} />
            History
          </span>
          <span className="tcw-item">
            <SettingsGlyph size={14} />
            Settings
          </span>
        </div>
        <div className="tcw-sect">
          <span>Tables</span>
          <span>5</span>
        </div>
        <ul className="tcw-tree">
          {WORKSPACE_TABLES.map((table, index) => (
            <li
              key={table}
              className={`tcw-sess${index === 0 ? " is-on" : ""}`}
            >
              <span>{table}</span>
              {index === 0 ? (
                <span className="tcw-sess-spin">
                  <SpinnerIcon size={12} />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </aside>
      <div className="tcw-main">
        <div className="tcw-bar">
          <span className="tcw-title">Acme SaaS</span>
          <span className="tcw-meta-top">SQLite · 127.0.0.1:7432</span>
        </div>
        <div className="tcw-chat">
          <div className="tcw-brief">
            rowsql --config ~/.rowsql/config.json --port 7432
          </div>
          <ol className="tcw-log">
            <li className="tcw-say" data-say="start">
              Connected locally on 127.0.0.1:7432.
            </li>
            {WORKSPACE_STEPS.map((step, index) => (
              <li
                key={step.label}
                className="tcw-step"
                data-step={index}
                data-s="done"
              >
                <span className="tcw-ico">
                  <span className="tcw-spin">
                    <SpinnerIcon size={15} />
                  </span>
                  <CheckIcon className="tcw-check" size={15} />
                </span>
                <span className="tcw-label">{step.label}</span>
                {step.swatches ? (
                  <span className="tcw-meta tcw-sw">
                    {step.swatches.map((hex) => (
                      <i key={hex} style={{ background: hex }} />
                    ))}
                  </span>
                ) : (
                  <span className="tcw-meta">{step.meta}</span>
                )}
              </li>
            ))}
            <li className="tcw-say tcw-say-end" data-say="end">
              Ready. Every query and edit logged locally.
            </li>
          </ol>
        </div>
      </div>
      <div className="tcw-panel" data-tab="browser">
        <div className="tcw-tabs">
          <span className="tcw-tab-ind" />
          <button
            type="button"
            className="tcw-tab tcw-tab-b"
            onClick={() => onSelectTab("browser")}
          >
            <GlobeGlyph size={13} />
            Preview
          </button>
          <button
            type="button"
            className="tcw-tab tcw-tab-d"
            onClick={() => onSelectTab("diff")}
          >
            <DiffGlyph size={13} />
            SQL / DDL
          </button>
        </div>
        <div className="tcw-panes">
          <div className="tcw-pane tcw-pane-diff">
            <div className="tcw-diff-head">SQL &amp; recent changes</div>
            <div className="tcw-diff-empty">No changes yet</div>
            <ul className="tcw-files">
              {WORKSPACE_DIFF_FILES.map(([path, delta], index) => (
                <li key={path} data-file={index}>
                  <FileGlyph size={13} />
                  <span>{path}</span>
                  <b>{delta}</b>
                </li>
              ))}
            </ul>
            <div className="tcw-code">
              {WORKSPACE_DDL_LINES.map((line, lineIndex) => (
                <span key={lineIndex}>
                  <b>+</b>
                  {line.map((token, tokenIndex) =>
                    token.kind === "p" ? (
                      token.text
                    ) : (
                      <em key={tokenIndex} className={token.kind}>
                        {token.text}
                      </em>
                    ),
                  )}
                </span>
              ))}
            </div>
          </div>
          <div className="tcw-pane tcw-pane-browser">
            <div className="tcw-url">
              <RefreshGlyph size={13} />
              <span className="tcw-field">127.0.0.1:7432</span>
              <span className="tcw-chip">
                <CheckIcon size={11} />
                PG
              </span>
              <span className="tcw-chip">
                <CheckIcon size={11} />
                SQLite
              </span>
            </div>
            <div className="tcw-view">
              <div className="tcw-page">
                <div className="tcw-page-col">
                  {WORKSPACE_SCREENS.map((screen) => (
                    <img
                      key={screen.src}
                      src={screen.src}
                      alt={screen.alt}
                      width={1440}
                      height={900}
                      loading="lazy"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
