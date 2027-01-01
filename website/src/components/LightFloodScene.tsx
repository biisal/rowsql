import { useEffect, useRef } from "react";
import { mountLightFloodScene } from "@/lib/lightFlood";

export function LightFloodScene() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const sectionEl = sectionRef.current;
    if (!sectionEl) {
      return;
    }
    return mountLightFloodScene(sectionEl, { hold: 2.3, phoneHold: 2 });
  }, []);

  return (
    <section
      ref={sectionRef}
      className="scene lf"
      data-scene="light-flood"
      aria-labelledby="lf-h"
    >
      <div className="scene-stage">
        <div className="lf-ground" aria-hidden="true" />
        <div className="lf-ground lf-ground--core" aria-hidden="true" />
        <div className="lf-ground lf-ground--night" aria-hidden="true" />
        <div className="lf-sun" aria-hidden="true">
          <div className="lf-halo" />
          <div className="lf-core" />
        </div>
        <div className="lf-night" aria-hidden="true">
          <div className="lf-night__fill" />
        </div>
        <div className="lf-grain" aria-hidden="true" />
        <h2 className="lf-line" id="lf-h">
          <span className="lf-lead">Open your database</span>{" "}
          <span className="lf-key">Just run rowsql.</span>
        </h2>
      </div>
    </section>
  );
}
