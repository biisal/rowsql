import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, type CSSProperties, type ReactNode } from "react";
import {
  CheckIcon,
  CodeGlyph,
  HistoryGlyph,
  SearchIcon,
  SettingsGlyph,
  TableGlyph,
} from "@/components/Icons";
import {
  ACTIVITY_BARS,
  DDL_CHECKS,
  EDITOR_KPIS,
  INSPECTOR_ROWS,
  SWITCHER_RESULTS,
  type SwitcherResultItem,
} from "@/data/content";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface StoryDefinition {
  id: string;
  title: string;
  body: string;
  tone: "silver" | "dark" | "mist";
  art: ReactNode;
}

const MAX_BAR = 90;
const AVG_COUNT =
  ACTIVITY_BARS.reduce((sum, item) => sum + item.count, 0) /
  ACTIVITY_BARS.length;
const PEAK_DAY = ACTIVITY_BARS.reduce((best, item) =>
  item.count > best.count ? item : best,
).day;

function barHeightPct(value: number): string {
  return `${((value / MAX_BAR) * 100).toFixed(1)}%`;
}

function enterDelay(index: number): CSSProperties {
  return { "--enter-i": index } as CSSProperties;
}

function ArtBackdrop() {
  return (
    <div className="fx" aria-hidden="true">
      <div className="fx-bg" />
      <div className="fx-glow" />
      <div className="fx-rings">
        <i className="fx-ring" />
        <i className="fx-ring fx-ring-2" />
      </div>
      <i className="fx-line fx-t" />
      <i className="fx-line fx-b" />
      <i className="fx-line fx-l" />
      <i className="fx-line fx-r" />
      <i className="fx-mark fx-m1" />
      <i className="fx-mark fx-m2" />
      <i className="fx-mark fx-m3" />
      <i className="fx-mark fx-m4" />
    </div>
  );
}

function renderSwitcherGlyph(icon: SwitcherResultItem["icon"]) {
  switch (icon) {
    case "table":
      return <TableGlyph />;
    case "code":
      return <CodeGlyph />;
    case "history":
      return <HistoryGlyph />;
    case "settings":
      return <SettingsGlyph />;
  }
}

const STORY_TIMELINES: Record<
  string,
  (select: gsap.utils.SelectorFunc) => gsap.core.Timeline
> = {
  switcher: (q) =>
    gsap
      .timeline({ paused: true })
      .from(q(".fs-row"), { opacity: 0, y: 5, duration: 0.4, stagger: 0.12 })
      .from(q(".fs-foot"), { opacity: 0, duration: 0.3 }),
  ddl: (q) =>
    gsap
      .timeline({ paused: true })
      .fromTo(
        q(".fi-was, .fi-a"),
        { opacity: 1 },
        { opacity: 0, duration: 0.18 },
        0.9,
      )
      .from(q(".fi-fixed, .fi-b"), { opacity: 0, duration: 0.35 }, 1.08)
      .from(
        q(".fi-strike"),
        { scaleX: 0, duration: 0.25, stagger: 0.08 },
        1.08,
      ),
  editor: (q) =>
    gsap
      .timeline({ paused: true })
      .from(q(".fa-col i"), {
        scaleY: 0,
        duration: 0.55,
        stagger: 0.045,
        ease: "power2.out",
      })
      .from(q(".fa-tip"), { y: 3, opacity: 0, duration: 0.25 }),
  responsive: (q) =>
    gsap
      .timeline({ paused: true })
      .from(q(".fm-row"), { opacity: 0, y: 6, duration: 0.4, stagger: 0.1 })
      .from(
        q(".fm-bar > i"),
        { scaleX: 0, duration: 0.7, ease: "power2.out" },
        0.3,
      ),
};

const STORIES: readonly StoryDefinition[] = [
  {
    id: "switcher",
    title: "Jump anywhere without the mouse",
    body: "Press Cmd/Ctrl+K to land on any table, page, or saved connection in a keystroke. Switch from a local SQLite file to PostgreSQL or MySQL without opening a settings wizard.",
    tone: "silver",
    art: (
      <div className="frag fs" aria-hidden="true">
        <div className="frag-bar">
          <span>Quick switcher</span>
          <code>⌘K</code>
        </div>
        <div className="fs-search">
          <SearchIcon size={15} />
          <span className="fs-q">customers</span>
        </div>
        <div className="fs-body">
          {SWITCHER_RESULTS.map((row) => (
            <div key={row.name} className="fs-row">
              <span className="fs-thumb">{renderSwitcherGlyph(row.icon)}</span>
              <span className="fs-text">
                <span className="fs-title">{row.name}</span>
                <span className="fs-meta">{row.meta}</span>
              </span>
              <span className="fs-chip">{row.shortcut}</span>
            </div>
          ))}
        </div>
        <div className="frag-foot fs-foot">
          <span className="frag-ok">
            <CheckIcon size={13} />3 matches ready
          </span>
          <span>Enter to jump</span>
        </div>
      </div>
    ),
  },
  {
    id: "ddl",
    title: "See the exact SQL before it runs",
    body: "Fat fingers welcome. Add columns, primary keys, defaults, and unique constraints visually while watching the exact CREATE TABLE statement update live for your database dialect.",
    tone: "dark",
    art: (
      <div className="frag fi" aria-hidden="true">
        <div className="frag-bar">
          <span>Table designer</span>
          <span className="fi-widths">
            <code>SQLite</code>
            <code>PG</code>
            <code>MySQL</code>
          </span>
        </div>
        <div className="fi-body">
          {DDL_CHECKS.map((item) => (
            <div key={item.id} className="fi-row">
              <span className="fi-text">
                <span className="fi-id">
                  <code>{item.id}</code>
                  <i className="fi-strike" />
                </span>
                <span className="fi-note">{item.note}</span>
              </span>
              <span className="fi-chip">
                <span className={`chip ${item.status} fi-was`}>DRAFT</span>
                <span className="chip fi-fixed">
                  <CheckIcon size={12} />
                  Valid
                </span>
              </span>
            </div>
          ))}
        </div>
        <div className="frag-foot fi-foot">
          <span className="fi-swap fi-round">
            <span className="fi-a">Drafting</span>
            <span className="fi-b">Verified</span>
          </span>
          <span className="fi-swap fi-res">
            <span className="fi-a">5 columns</span>
            <span className="fi-b">Ready to create</span>
          </span>
        </div>
      </div>
    ),
  },
  {
    id: "editor",
    title: "Tabs that remember where you left off",
    body: "Write SQL with table-name autocomplete in persistent tabs per connection. Run the whole tab or just the lines you highlighted with Cmd/Ctrl+Enter, filter results, and copy CSV or JSON in one click.",
    tone: "mist",
    art: (
      <div className="frag fa" aria-hidden="true">
        <div className="frag-bar">
          <span>revenue_by_plan.sql</span>
          <span>SQLite</span>
        </div>
        <div className="fa-kpis">
          {EDITOR_KPIS.map((kpi) => (
            <div key={kpi.label} className="fa-kpi">
              <span>{kpi.label}</span>
              <b>{kpi.value}</b>
              <em>{kpi.delta}</em>
            </div>
          ))}
        </div>
        <div className="fa-chart">
          <div className="fa-head">Queries logged in History</div>
          <div className="fa-plot">
            <span
              className="fa-avg"
              style={{ bottom: barHeightPct(AVG_COUNT) }}
            >
              <span>avg {AVG_COUNT.toFixed(0)}</span>
            </span>
            {ACTIVITY_BARS.map((bar) => {
              const isPeak = bar.day === PEAK_DAY;
              return (
                <span
                  key={bar.day}
                  className="fa-col"
                  style={{ "--h": barHeightPct(bar.count) } as CSSProperties}
                >
                  <i className={isPeak ? "on" : undefined}>
                    {isPeak ? <b className="fa-hot" /> : null}
                  </i>
                  {isPeak ? (
                    <span className="fa-tip">
                      <span>
                        {bar.day} · {bar.count}
                      </span>
                    </span>
                  ) : null}
                </span>
              );
            })}
          </div>
        </div>
        <div className="fa-axis">
          {ACTIVITY_BARS.map((bar) => (
            <span key={bar.day}>{bar.day}</span>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "responsive",
    title: "Inspect rows without squinting",
    body: "Click any row to read formatted values and pretty-printed JSON in the docked inspector. Step forward or back, edit fields inline, or delete with two-step confirmation — cleanly even in a narrow split pane.",
    tone: "dark",
    art: (
      <div className="fm" aria-hidden="true">
        <i className="fm-ghost fm-g1" />
        <i className="fm-ghost fm-g2" />
        <div className="fm-phone">
          <div className="fm-screen">
            <div className="fm-status">
              <span>9:41</span>
              <i className="fm-island" />
              <i className="fm-batt" />
            </div>
            <div className="fm-head">
              <b>customers</b>
              <span>28 rows · Acme SaaS</span>
            </div>
            <div className="fm-seg">
              <span className="on">Data</span>
              <span>Schema</span>
              <span>JSON</span>
            </div>
            <div className="fm-list">
              {INSPECTOR_ROWS.map((row) => (
                <div key={row.id} className="fm-row">
                  <span className="fm-thumb">{row.id}</span>
                  <span className="fm-text">
                    <span className="fm-name">{row.name}</span>
                    <span className="fm-note">{row.detail}</span>
                  </span>
                  <span className="fm-temp">{row.metric}</span>
                  {row.active ? (
                    <i className="fm-bar">
                      <i />
                    </i>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="fm-cta">Edit Row</div>
          </div>
        </div>
      </div>
    ),
  },
];

export function FeatureStories() {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils
          .toArray<HTMLElement>(".feature", sectionRef.current)
          .forEach((article) => {
            const select = gsap.utils.selector(article);
            const timeline =
              STORY_TIMELINES[article.dataset.story ?? ""]?.(select);
            if (!timeline) {
              return;
            }
            ScrollTrigger.create({
              trigger: article,
              start: "top 78%",
              once: true,
              onEnter: () => {
                timeline.play();
              },
            });
          });
      });
      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section
      ref={sectionRef}
      id="features"
      className="section"
      aria-labelledby="features-title"
    >
      <div className="wrap">
        <div className="section-head">
          <h2 id="features-title" data-enter="true">
            Built to get out of your way
          </h2>
        </div>
      </div>
      <div className="wrap-wide feats">
        {STORIES.map((story, index) => (
          <article
            key={story.id}
            className={`feature is-${story.tone}${index % 2 ? " flip" : ""}`}
            data-story={story.id}
          >
            <div className="feature-art">
              <ArtBackdrop />
              {story.id === "responsive" ? (
                story.art
              ) : (
                <div className="feat-float">
                  <i className="fx-sheet fx-s2" aria-hidden="true" />
                  <i className="fx-sheet fx-s1" aria-hidden="true" />
                  {story.art}
                </div>
              )}
            </div>
            <div className="feature-copy">
              <h3 data-enter="true" style={enterDelay(1)}>
                {story.title}
              </h3>
              <p data-enter="true" style={enterDelay(2)}>
                {story.body}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
