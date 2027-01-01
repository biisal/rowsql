import { useEffect, useRef, useState } from "react";
import { HERO_SHOWCASE_ITEMS } from "@/data/content";
import { useTabKeys } from "@/hooks/useTabKeys";

interface ShowcaseState {
  active: number;
  previous: number | null;
  dir: "next" | "back";
  turned: boolean;
}

export function HeroWorkTabs() {
  const [state, setState] = useState<ShowcaseState>({
    active: 0,
    previous: null,
    dir: "next",
    turned: false,
  });

  const selectTab = (nextIndex: number) => {
    setState((prev) =>
      nextIndex === prev.active
        ? prev
        : {
            active: nextIndex,
            previous: prev.active,
            dir: nextIndex > prev.active ? "next" : "back",
            turned: true,
          },
    );
  };

  const { onKeyDown, tabProps } = useTabKeys(
    HERO_SHOWCASE_ITEMS.length,
    state.active,
    selectTab,
  );
  const tablistRef = useRef<HTMLDivElement>(null);
  const chipRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const listEl = tablistRef.current;
    const chipEl = chipRef.current;
    if (!listEl || !chipEl) {
      return;
    }

    const syncChipPosition = () => {
      const activeTab =
        listEl.querySelectorAll<HTMLButtonElement>('[role="tab"]')[
          state.active
        ];
      if (!activeTab) {
        return;
      }
      const totalWidth = listEl.scrollWidth;
      const totalHeight = listEl.clientHeight;
      chipEl.style.width = `${totalWidth}px`;
      const insetRight =
        totalWidth - activeTab.offsetLeft - activeTab.offsetWidth;
      const insetBottom =
        totalHeight - activeTab.offsetTop - activeTab.offsetHeight;
      chipEl.style.clipPath = `inset(${activeTab.offsetTop}px ${insetRight}px ${insetBottom}px ${activeTab.offsetLeft}px round 10px)`;
      listEl.dataset.chip = "";
    };

    syncChipPosition();
    const observer = new ResizeObserver(syncChipPosition);
    observer.observe(listEl);
    return () => observer.disconnect();
  }, [state.active]);

  return (
    <div className="work" data-hero-light="true">
      <div
        ref={tablistRef}
        className="tabs"
        role="tablist"
        aria-label="RowSQL application views"
        onKeyDown={onKeyDown}
      >
        <span className="tabs-chip" aria-hidden="true">
          <span ref={chipRef} />
        </span>
        {HERO_SHOWCASE_ITEMS.map((item, index) => (
          <button
            key={item.id}
            {...tabProps(index)}
            type="button"
            role="tab"
            id={`work-tab-${index}`}
            aria-selected={state.active === index}
            aria-controls="work-stage"
            className="tab"
            onClick={() => selectTab(index)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="work-scene">
        <div className="work-frame">
          <div
            id="work-stage"
            role="tabpanel"
            aria-labelledby={`work-tab-${state.active}`}
            className="work-stage"
            data-dir={state.dir}
          >
            {HERO_SHOWCASE_ITEMS.map((item, index) => {
              const shotState =
                index === state.active
                  ? "on"
                  : index === state.previous
                    ? "off"
                    : "idle";
              return (
                <div
                  key={item.id}
                  className="work-shot"
                  data-state={shotState}
                  data-turned={state.turned ? "" : undefined}
                >
                  <img
                    src={item.src}
                    alt={index === state.active ? item.alt : ""}
                    aria-hidden={index !== state.active}
                    width={1440}
                    height={900}
                    loading="eager"
                    fetchPriority={index === 0 ? "high" : "low"}
                    draggable={false}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
