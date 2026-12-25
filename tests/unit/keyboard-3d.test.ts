import { describe, expect, it } from "vitest";
import {
  KEY_PAN_STEP_PX,
  KEY_PITCH_STEP_DEG,
  KEY_ROTATE_STEP_DEG,
  KEY_ZOOM_STEP,
  isEditableEventTarget,
  mapKeyEventToCameraAction,
} from "@/lib/map/keyboard-3d";

describe("isEditableEventTarget", () => {
  it("returns true for form controls and contenteditable elements", () => {
    expect(isEditableEventTarget({ tagName: "INPUT" })).toBe(true);
    expect(isEditableEventTarget({ tagName: "textarea" })).toBe(true);
    expect(isEditableEventTarget({ tagName: "SELECT" })).toBe(true);
    expect(isEditableEventTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(
      isEditableEventTarget({
        tagName: "DIV",
        getAttribute: (name: string) => (name === "contenteditable" ? "" : null),
      }),
    ).toBe(true);
    expect(
      isEditableEventTarget({
        tagName: "DIV",
        getAttribute: (name: string) => (name === "contenteditable" ? "true" : null),
      }),
    ).toBe(true);
    expect(
      isEditableEventTarget({
        tagName: "SPAN",
        closest: (selector: string) => (selector.includes("input") ? {} : null),
      }),
    ).toBe(true);
  });

  it("returns false for non-editable targets and null", () => {
    expect(isEditableEventTarget(null)).toBe(false);
    expect(isEditableEventTarget(undefined)).toBe(false);
    expect(isEditableEventTarget({ tagName: "DIV" })).toBe(false);
    expect(isEditableEventTarget({ tagName: "CANVAS" })).toBe(false);
    expect(isEditableEventTarget({ tagName: "BUTTON" })).toBe(false);
  });
});

describe("mapKeyEventToCameraAction", () => {
  it("maps WASD and arrow keys to camera-relative pan actions", () => {
    expect(mapKeyEventToCameraAction({ key: "w" })).toEqual({
      type: "pan",
      dx: 0,
      dy: -KEY_PAN_STEP_PX,
    });
    expect(mapKeyEventToCameraAction({ key: "W" })).toEqual({
      type: "pan",
      dx: 0,
      dy: -KEY_PAN_STEP_PX,
    });
    expect(mapKeyEventToCameraAction({ key: "ArrowUp" })).toEqual({
      type: "pan",
      dx: 0,
      dy: -KEY_PAN_STEP_PX,
    });
    expect(mapKeyEventToCameraAction({ key: "s" })).toEqual({
      type: "pan",
      dx: 0,
      dy: KEY_PAN_STEP_PX,
    });
    expect(mapKeyEventToCameraAction({ key: "ArrowDown" })).toEqual({
      type: "pan",
      dx: 0,
      dy: KEY_PAN_STEP_PX,
    });
    expect(mapKeyEventToCameraAction({ key: "a" })).toEqual({
      type: "pan",
      dx: -KEY_PAN_STEP_PX,
      dy: 0,
    });
    expect(mapKeyEventToCameraAction({ key: "ArrowLeft" })).toEqual({
      type: "pan",
      dx: -KEY_PAN_STEP_PX,
      dy: 0,
    });
    expect(mapKeyEventToCameraAction({ key: "d" })).toEqual({
      type: "pan",
      dx: KEY_PAN_STEP_PX,
      dy: 0,
    });
    expect(mapKeyEventToCameraAction({ key: "ArrowRight" })).toEqual({
      type: "pan",
      dx: KEY_PAN_STEP_PX,
      dy: 0,
    });
  });

  it("maps Shift+Arrows, Q/E and R/F to rotate and pitch actions", () => {
    expect(mapKeyEventToCameraAction({ key: "ArrowUp", shiftKey: true })).toEqual({
      type: "pitch",
      deltaDeg: KEY_PITCH_STEP_DEG,
    });
    expect(mapKeyEventToCameraAction({ key: "ArrowDown", shiftKey: true })).toEqual({
      type: "pitch",
      deltaDeg: -KEY_PITCH_STEP_DEG,
    });
    expect(mapKeyEventToCameraAction({ key: "ArrowLeft", shiftKey: true })).toEqual({
      type: "rotate",
      deltaDeg: -KEY_ROTATE_STEP_DEG,
    });
    expect(mapKeyEventToCameraAction({ key: "ArrowRight", shiftKey: true })).toEqual({
      type: "rotate",
      deltaDeg: KEY_ROTATE_STEP_DEG,
    });
    expect(mapKeyEventToCameraAction({ key: "q" })).toEqual({
      type: "rotate",
      deltaDeg: -KEY_ROTATE_STEP_DEG,
    });
    expect(mapKeyEventToCameraAction({ key: "E" })).toEqual({
      type: "rotate",
      deltaDeg: KEY_ROTATE_STEP_DEG,
    });
    expect(mapKeyEventToCameraAction({ key: "r" })).toEqual({
      type: "pitch",
      deltaDeg: KEY_PITCH_STEP_DEG,
    });
    expect(mapKeyEventToCameraAction({ key: "F" })).toEqual({
      type: "pitch",
      deltaDeg: -KEY_PITCH_STEP_DEG,
    });
  });

  it("maps zoom, north reset, 3D toggle, help, escape, and Space", () => {
    expect(mapKeyEventToCameraAction({ key: "+" })).toEqual({
      type: "zoom",
      delta: KEY_ZOOM_STEP,
    });
    expect(mapKeyEventToCameraAction({ key: "=" })).toEqual({
      type: "zoom",
      delta: KEY_ZOOM_STEP,
    });
    expect(mapKeyEventToCameraAction({ key: "-" })).toEqual({
      type: "zoom",
      delta: -KEY_ZOOM_STEP,
    });
    expect(mapKeyEventToCameraAction({ key: "_" })).toEqual({
      type: "zoom",
      delta: -KEY_ZOOM_STEP,
    });
    expect(mapKeyEventToCameraAction({ key: "n" })).toEqual({ type: "reset-north" });
    expect(mapKeyEventToCameraAction({ key: "3" })).toEqual({ type: "toggle-3d" });
    expect(mapKeyEventToCameraAction({ key: "?" })).toEqual({ type: "toggle-help" });
    expect(mapKeyEventToCameraAction({ key: "Escape" })).toEqual({ type: "escape" });
    expect(mapKeyEventToCameraAction({ key: " ", code: "Space" })).toEqual({
      type: "toggle-drag-mode",
    });
    expect(
      mapKeyEventToCameraAction({ key: " ", code: "Space", target: { tagName: "BUTTON" } }),
    ).toBeNull();
  });

  it("ignores events with Ctrl/Meta/Alt, editable targets, or unmapped keys", () => {
    expect(mapKeyEventToCameraAction({ key: "w", ctrlKey: true })).toBeNull();
    expect(mapKeyEventToCameraAction({ key: "3", metaKey: true })).toBeNull();
    expect(mapKeyEventToCameraAction({ key: "n", altKey: true })).toBeNull();
    expect(
      mapKeyEventToCameraAction({ key: "w", target: { tagName: "INPUT" } }),
    ).toBeNull();
    expect(
      mapKeyEventToCameraAction({ key: "3", target: { tagName: "TEXTAREA" } }),
    ).toBeNull();
    expect(
      mapKeyEventToCameraAction({
        key: " ",
        code: "Space",
        target: { tagName: "SELECT" },
      }),
    ).toBeNull();
    expect(mapKeyEventToCameraAction({ key: "x" })).toBeNull();
  });

  it("ignores navigation and camera shortcuts when the place search combobox input is focused", () => {
    const searchInputTarget = {
      tagName: "INPUT",
      getAttribute: (name: string) => {
        if (name === "type") return "search";
        if (name === "role") return "combobox";
        return null;
      },
    };

    expect(isEditableEventTarget(searchInputTarget)).toBe(true);
    for (const event of [
      { key: "w", target: searchInputTarget },
      { key: "a", target: searchInputTarget },
      { key: "s", target: searchInputTarget },
      { key: "d", target: searchInputTarget },
      { key: "ArrowDown", target: searchInputTarget },
      { key: "ArrowUp", target: searchInputTarget },
      { key: "3", target: searchInputTarget },
      { key: "n", target: searchInputTarget },
      { key: "?", target: searchInputTarget },
      { key: "Escape", target: searchInputTarget },
      { key: " ", code: "Space", target: searchInputTarget },
    ]) {
      expect(mapKeyEventToCameraAction(event)).toBeNull();
    }
  });
});
