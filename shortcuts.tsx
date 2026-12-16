import React, { useEffect } from "react";

const commands = [
  ["k", "Find a case", "Search all cases and reset active filters"],
  ["enter", "New case", "From Overview, All cases or Change requests"],
  ["s", "Save case", "Only while editing a case"],
  ["/", "Keyboard shortcuts", "Open or close this list"],
] as const;
type Key = (typeof commands)[number][0];
export function useShortcuts(dispatch: (key: Key) => void) {
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        event.ctrlKey === event.metaKey
      )
        return;
      const key = commands.find(
        ([name]) => name === event.key.toLowerCase(),
      )?.[0];
      if (!key) return;
      const dialog = document.querySelector("dialog[open]");
      if (
        dialog &&
        !(key === "s" && dialog.matches(".editor")) &&
        !(key === "/" && dialog.matches(".keyHelp"))
      )
        return;
      if (key === "s" && !dialog) return;
      if (
        key === "enter" &&
        (event.target as HTMLElement)?.closest?.(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      event.preventDefault();
      if (!event.repeat) dispatch(key);
    }
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, [dispatch]);
}
export function ShortcutHelp({ close }: { close: () => void }) {
  const mod = navigator.platform.includes("Mac") ? "⌘" : "Ctrl";
  return (
    <dialog
      className="keyHelp"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onClose={close}
      aria-labelledby="keyHelpTitle"
    >
      <h2 id="keyHelpTitle">Keyboard shortcuts</h2>
      {commands.map(([key, title, description]) => (
        <div key={key}>
          <div>
            <b>{title}</b>
            <p>{description}</p>
          </div>
          <kbd>
            {mod} + {key === "enter" ? "Enter" : key.toUpperCase()}
          </kbd>
        </div>
      ))}
      <div>
        <b>Close a dialog</b>
        <kbd>Esc</kbd>
      </div>
      <button className="primary" onClick={() => close()}>
        Close shortcuts
      </button>
    </dialog>
  );
}
