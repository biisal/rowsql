import { useRef, type KeyboardEvent } from "react";

export function useTabKeys(
  count: number,
  activeIndex: number,
  onSelect: (index: number) => void,
) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const nextByKey: Record<string, number> = {
      ArrowRight: activeIndex + 1,
      ArrowLeft: activeIndex - 1,
      Home: 0,
      End: count - 1,
    };
    if (!(event.key in nextByKey)) {
      return;
    }
    event.preventDefault();
    const nextIndex = (nextByKey[event.key] + count) % count;
    onSelect(nextIndex);
    refs.current[nextIndex]?.focus();
  };

  const getTabProps = (index: number) => ({
    ref: (node: HTMLButtonElement | null) => {
      refs.current[index] = node;
    },
    tabIndex: index === activeIndex ? 0 : -1,
  });

  return { onKeyDown: handleKeyDown, tabProps: getTabProps };
}
