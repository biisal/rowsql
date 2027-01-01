import type { CSSProperties } from "react";
import { FAQ_ITEMS } from "@/data/content";

function enterDelay(index: number): CSSProperties {
  return { "--enter-i": index } as CSSProperties;
}

export function FaqSection() {
  return (
    <section id="faq" className="section" aria-labelledby="questions-title">
      <div className="wrap">
        <div className="section-head">
          <h2 id="questions-title" data-enter="true">
            Common questions
          </h2>
        </div>
        <div className="cells faq" data-enter="true" style={enterDelay(2)}>
          {FAQ_ITEMS.map((item, index) => (
            <div key={item.question}>
              <div
                data-enter="true"
                style={enterDelay(3 + Math.floor(index / 2))}
              >
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
