import { FooterSunrise } from "@/components/FooterSunrise";
import { InstallCommand } from "@/components/InstallCommand";
import {
  ROWSQL_AUTHOR_X_URL,
  ROWSQL_GITHUB_URL,
  ROWSQL_INSTALL_COMMAND,
  ROWSQL_LICENSE_URL,
  ROWSQL_RELEASES_URL,
  ROWSQL_VERSION,
} from "@/data/content";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap-wide foot-grid">
        <div className="foot-cta" data-enter="true">
          <h2>Get RowSQL</h2>
          <p>Paste into your terminal, then run rowsql.</p>
          <InstallCommand command={ROWSQL_INSTALL_COMMAND} />
        </div>
        <nav aria-label="Navigate" className="foot-col">
          <h3>Navigate</h3>
          <ul>
            <li>
              <a href="#features">Features</a>
            </li>
            <li>
              <a href="#themes">Themes</a>
            </li>
            <li>
              <a href="#install">Install</a>
            </li>
            <li>
              <a href="#faq">FAQ</a>
            </li>
          </ul>
        </nav>
        <nav aria-label="Project" className="foot-col">
          <h3>Project</h3>
          <ul>
            <li>
              <a href={ROWSQL_GITHUB_URL} target="_blank" rel="noreferrer">
                GitHub
              </a>
            </li>
            <li>
              <a href={ROWSQL_RELEASES_URL} target="_blank" rel="noreferrer">
                Releases
              </a>
            </li>
            <li>
              <a href={ROWSQL_LICENSE_URL} target="_blank" rel="noreferrer">
                MIT License
              </a>
            </li>
            <li>
              <a href={ROWSQL_AUTHOR_X_URL} target="_blank" rel="noreferrer">
                @biisal18
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="wrap-wide foot-notes">
        <p>
          Made by{" "}
          <a href={ROWSQL_AUTHOR_X_URL} target="_blank" rel="noreferrer">
            Avisek Ray
          </a>
          .
        </p>
        <p className="foot-credits">
          <span>© 2026 RowSQL</span>
          <a href={ROWSQL_LICENSE_URL} target="_blank" rel="noreferrer">
            MIT license
          </a>
          <a href={ROWSQL_RELEASES_URL} target="_blank" rel="noreferrer">
            {ROWSQL_VERSION}
          </a>
        </p>
        <p className="foot-disclaimer">
          Free, open source under MIT. Nobody sees an invoice.
        </p>
      </div>
      <FooterSunrise />
    </footer>
  );
}
