/**
 * Ren tastatur-mapping for PC-navigasjon i 2D og 3D uten WebGL-avhengighet.
 */
export const KEY_PAN_STEP_PX = 120;
export const KEY_ROTATE_STEP_DEG = 15;
export const KEY_PITCH_STEP_DEG = 10;
export const KEY_ZOOM_STEP = 1;

export interface KeyboardEventLike {
  readonly key: string;
  readonly code?: string;
  readonly shiftKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
  readonly target?: unknown;
}

export type KeyboardCameraAction =
  | { readonly type: "pan"; readonly dx: number; readonly dy: number }
  | { readonly type: "rotate"; readonly deltaDeg: number }
  | { readonly type: "pitch"; readonly deltaDeg: number }
  | { readonly type: "zoom"; readonly delta: number }
  | { readonly type: "reset-north" }
  | { readonly type: "toggle-3d" }
  | { readonly type: "toggle-drag-mode" }
  | { readonly type: "toggle-help" }
  | { readonly type: "escape" };

export interface KeyboardShortcutItem {
  readonly keys: string;
  readonly description: string;
  readonly group: "mouse" | "keyboard";
}

export const KEYBOARD_SHORTCUT_ITEMS: readonly KeyboardShortcutItem[] = [
  {
    keys: "Venstreklikk + dra",
    description: "Panorer eller roter & vipp (valgt modus)",
    group: "mouse",
  },
  {
    keys: "Høyreklikk / Ctrl + dra",
    description: "Roter og vipp kameraet direkte",
    group: "mouse",
  },
  {
    keys: "Scroll / klyp",
    description: "Zoom inn og ut",
    group: "mouse",
  },
  {
    keys: "W / A / S / D · Piltaster",
    description: "Panorer relativt til kameraretning",
    group: "keyboard",
  },
  {
    keys: "Q / E · Shift + ← / →",
    description: "Roter kamera ±15°",
    group: "keyboard",
  },
  {
    keys: "R / F · Shift + ↑ / ↓",
    description: "Vipp kamera opp / ned ±10°",
    group: "keyboard",
  },
  {
    keys: "+ / −",
    description: "Zoom inn / ut",
    group: "keyboard",
  },
  {
    keys: "N",
    description: "Pek nord opp",
    group: "keyboard",
  },
  {
    keys: "3",
    description: "Veksle mellom 2D og 3D",
    group: "keyboard",
  },
  {
    keys: "Space",
    description: "Veksle Panorer / Roter & vipp",
    group: "keyboard",
  },
  {
    keys: "? / Esc",
    description: "Vis/lukk hjelp eller gå tilbake til Panorer",
    group: "keyboard",
  },
];

interface ElementLike {
  readonly tagName?: unknown;
  readonly isContentEditable?: unknown;
  readonly getAttribute?: (name: string) => string | null;
  readonly closest?: (selector: string) => unknown;
}

const EDITABLE_SELECTOR =
  "input, textarea, select, [contenteditable=''], [contenteditable='true'], [contenteditable='plaintext-only']";
const INTERACTIVE_SELECTOR =
  "button, a, summary, [role='button'], [role='tab']";
const INTERACTIVE_ROLES = new Set([
  "button",
  "tab",
  "checkbox",
  "radio",
  "switch",
  "menuitem",
]);

function asElementLike(target: unknown): ElementLike | null {
  if (!target || typeof target !== "object") return null;
  return target as ElementLike;
}

function getTagName(el: ElementLike): string {
  return typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
}

/**
 * Returnerer true når tastetrykket skjer inni et skjemafelt eller redigerbart element.
 */
export function isEditableEventTarget(target: unknown): boolean {
  const el = asElementLike(target);
  if (!el) return false;

  const tag = getTagName(el);
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }

  if (el.isContentEditable === true) {
    return true;
  }

  const contentEditable = el.getAttribute?.("contenteditable");
  if (
    contentEditable === "" ||
    contentEditable === "true" ||
    contentEditable === "plaintext-only"
  ) {
    return true;
  }

  return el.closest?.(EDITABLE_SELECTOR) != null;
}

/**
 * Unngår at Space kapres når en knapp, lenke eller fane har tastaturfokus.
 */
export function isInteractiveControlTarget(target: unknown): boolean {
  const el = asElementLike(target);
  if (!el) return false;

  const tag = getTagName(el);
  if (tag === "BUTTON" || tag === "A" || tag === "SUMMARY") {
    return true;
  }

  const role = el.getAttribute?.("role")?.toLowerCase();
  if (role && INTERACTIVE_ROLES.has(role)) {
    return true;
  }

  return el.closest?.(INTERACTIVE_SELECTOR) != null;
}

/**
 * Mapper et tastaturevent til en kamerahandling, eller null dersom tasten ikke
 * skal håndteres av kartnavigasjonen.
 */
export function mapKeyEventToCameraAction(
  event: KeyboardEventLike,
): KeyboardCameraAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }

  if (isEditableEventTarget(event.target)) {
    return null;
  }

  const { key, code, shiftKey } = event;

  if (shiftKey) {
    if (key === "ArrowUp") return { type: "pitch", deltaDeg: KEY_PITCH_STEP_DEG };
    if (key === "ArrowDown") return { type: "pitch", deltaDeg: -KEY_PITCH_STEP_DEG };
    if (key === "ArrowLeft") return { type: "rotate", deltaDeg: -KEY_ROTATE_STEP_DEG };
    if (key === "ArrowRight") return { type: "rotate", deltaDeg: KEY_ROTATE_STEP_DEG };
  }

  switch (key) {
    case "ArrowUp":
    case "w":
    case "W":
      return { type: "pan", dx: 0, dy: -KEY_PAN_STEP_PX };
    case "ArrowDown":
    case "s":
    case "S":
      return { type: "pan", dx: 0, dy: KEY_PAN_STEP_PX };
    case "ArrowLeft":
    case "a":
    case "A":
      return { type: "pan", dx: -KEY_PAN_STEP_PX, dy: 0 };
    case "ArrowRight":
    case "d":
    case "D":
      return { type: "pan", dx: KEY_PAN_STEP_PX, dy: 0 };
    case "q":
    case "Q":
      return { type: "rotate", deltaDeg: -KEY_ROTATE_STEP_DEG };
    case "e":
    case "E":
      return { type: "rotate", deltaDeg: KEY_ROTATE_STEP_DEG };
    case "r":
    case "R":
      return { type: "pitch", deltaDeg: KEY_PITCH_STEP_DEG };
    case "f":
    case "F":
      return { type: "pitch", deltaDeg: -KEY_PITCH_STEP_DEG };
    case "+":
    case "=":
      return { type: "zoom", delta: KEY_ZOOM_STEP };
    case "-":
    case "_":
      return { type: "zoom", delta: -KEY_ZOOM_STEP };
    case "n":
    case "N":
      return { type: "reset-north" };
    case "3":
      return { type: "toggle-3d" };
    case "?":
      return { type: "toggle-help" };
    case "Escape":
      return { type: "escape" };
    default:
      break;
  }

  if (key === " " || code === "Space") {
    if (isInteractiveControlTarget(event.target)) {
      return null;
    }
    return { type: "toggle-drag-mode" };
  }

  return null;
}
