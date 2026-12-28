import { useEffect, useRef } from "react";

export interface ShortcutBinding {
  key: string;
  mod?: boolean;
  allowInEditable?: boolean;
  handler: (event: KeyboardEvent) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest(".monaco-editor"));
}

export function useKeyboardShortcuts(bindings: ShortcutBinding[]) {
  const bindingsRef = useRef(bindings);
  useEffect(() => {
    bindingsRef.current = bindings;
  }, [bindings]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const hasMod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const editable = isEditableElement(event.target);

      for (const binding of bindingsRef.current) {
        if (binding.key.toLowerCase() !== key) continue;
        if (Boolean(binding.mod) !== hasMod) continue;
        if (!binding.allowInEditable && editable) continue;
        binding.handler(event);
        break;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
