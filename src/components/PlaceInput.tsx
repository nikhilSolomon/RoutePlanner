import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Suggestion } from "../lib/places";
import type { Spot } from "../lib/types";
import { CloseIcon } from "./icons";

/** A place already known to the app, offered without asking Google. */
export interface Shortcut {
  key: string;
  /** "Home", "Work", "Saved" or "Recent". */
  tag: string;
  spot: Spot;
}

interface Props {
  label: string;
  placeholder: string;
  value: Spot | null;
  onChange: (spot: Spot | null) => void;
  suggest: (input: string) => Promise<Suggestion[]>;
  marker: "origin" | "destination";
  /** Saved and recent places, listed as soon as the field is focused. */
  shortcuts?: Shortcut[];
  /** Extra control shown inside the field, e.g. the "my location" button. */
  action?: ReactNode;
}

interface Row {
  key: string;
  main: string;
  secondary: string;
  tag?: string;
  resolve: () => Promise<Spot>;
}

const NO_SHORTCUTS: Shortcut[] = [];

export function PlaceInput({
  label,
  placeholder,
  value,
  onChange,
  suggest,
  marker,
  shortcuts = NO_SHORTCUTS,
  action,
}: Props) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value?.name ?? "");
  const [items, setItems] = useState<Suggestion[]>([]);
  /** True once the user has edited the text since focusing the field. */
  const [typed, setTyped] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);
  const timerRef = useRef<number | undefined>(undefined);

  // Follow changes made elsewhere (swap, my location, "route to parking").
  useEffect(() => {
    setText(value?.name ?? "");
    setTyped(false);
  }, [value]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  // Saved and recent places come first and cost nothing; typing narrows them.
  const needle = typed ? text.trim().toLowerCase() : "";
  const quick = needle
    ? shortcuts.filter((s) =>
        `${s.tag} ${s.spot.name} ${s.spot.address ?? ""}`.toLowerCase().includes(needle),
      )
    : shortcuts;
  const rows: Row[] = [
    ...quick.map((s) => ({
      key: `known:${s.key}`,
      main: s.spot.name,
      secondary: s.spot.address ?? "",
      tag: s.tag,
      resolve: async () => s.spot,
    })),
    ...(typed ? items : [])
      .filter((item) => !quick.some((s) => s.spot.placeId === item.placeId))
      .map((item) => ({
        key: item.placeId,
        main: item.main,
        secondary: item.secondary,
        resolve: item.resolve,
      })),
  ];
  const current = Math.min(active, rows.length - 1);

  function query(input: string) {
    setText(input);
    setTyped(true);
    setError(null);
    setActive(0);
    window.clearTimeout(timerRef.current);
    const id = ++requestRef.current;
    // Every lookup is a billed Google request, so wait for a real pause.
    if (input.trim().length < 3) {
      setItems([]);
      setOpen(document.activeElement === inputRef.current);
      return;
    }
    timerRef.current = window.setTimeout(async () => {
      try {
        const found = await suggest(input);
        if (id !== requestRef.current) return;
        setItems(found);
        setActive(0);
        setOpen(true);
      } catch {
        if (id !== requestRef.current) return;
        setItems([]);
        setError(
          "Search is unavailable. The key's daily limit may be used up, or Places API (New) is not enabled for it.",
        );
      }
    }, 350);
  }

  async function pick(row: Row) {
    requestRef.current++;
    window.clearTimeout(timerRef.current);
    setOpen(false);
    setText(row.main);
    setTyped(false);
    try {
      onChange(await row.resolve());
    } catch {
      setError("Could not load that place. Try another result.");
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open || rows.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      void pick(rows[current]);
    }
  }

  const showList = open && rows.length > 0;

  return (
    <div className="place-input">
      <label className="field">
        <span className={`field-dot field-dot-${marker}`} aria-hidden="true" />
        <span className="visually-hidden">{label}</span>
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList ? `${listId}-${current}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={text}
          onChange={(e) => query(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={(e) => {
            e.target.select();
            setTyped(false);
            setActive(0);
            setOpen(true);
          }}
          onBlur={() => {
            // Let a click on a suggestion land before the list closes.
            window.setTimeout(() => setOpen(false), 150);
            if (value && text.trim() === "") onChange(null);
            else if (value) setText(value.name);
          }}
        />
        {text && (
          <button
            type="button"
            className="icon-button field-clear"
            aria-label={`Clear ${label.toLowerCase()}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              query("");
              onChange(null);
            }}
          >
            <CloseIcon size={14} />
          </button>
        )}
        {action}
      </label>

      {showList && (
        <ul className="suggestions" id={listId} role="listbox">
          {rows.map((row, i) => (
            <li
              key={row.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === current}
              className={i === current ? "is-active" : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => void pick(row)}
            >
              <span className="suggestion-main">
                {row.tag && <span className={`suggestion-tag tag-${row.tag.toLowerCase()}`}>{row.tag}</span>}
                {row.main}
              </span>
              {row.secondary && (
                <span className="suggestion-secondary">{row.secondary}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
