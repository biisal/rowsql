import { useEffect } from "react";

export function useEnterObserver(): void {
  useEffect(() => {
    const html = document.documentElement;
    if (!("IntersectionObserver" in window)) {
      document
        .querySelectorAll("[data-enter]:not([data-entered])")
        .forEach((el) => el.setAttribute("data-entered", ""));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-entered", "");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.01 },
    );

    const observePending = () => {
      document
        .querySelectorAll("[data-enter]:not([data-entered])")
        .forEach((el) => observer.observe(el));
    };

    observePending();
    html.classList.add("enter-ready");

    const mutationObserver = new MutationObserver(observePending);
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
      html.classList.remove("enter-ready");
    };
  }, []);
}
