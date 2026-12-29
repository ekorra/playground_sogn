import { useCallback, useEffect, useState } from "react";

export const TOUCH_3D_HINT_STORAGE_KEY = "playground_sogn:3d-hint:v1";
export const TOUCH_3D_HINT_MS = 8_000;

/** `true` bare første gang. Uten lagring vises ikke hintet, så det aldri maser. */
export function claimTouch3DHint(
  storage: Pick<Storage, "getItem" | "setItem">,
): boolean {
  try {
    if (storage.getItem(TOUCH_3D_HINT_STORAGE_KEY)) return false;
    storage.setItem(TOUCH_3D_HINT_STORAGE_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/** Viser hjelp om fingerbevegelser kort, første gang 3D brukes på berøringsskjerm. */
export function useTouch3DHint(active: boolean) {
  const [visible, setVisible] = useState(false);
  const dismiss = useCallback(() => setVisible(false), []);

  useEffect(() => {
    if (!active) return;
    let storage: Storage;
    try {
      storage = window.localStorage;
    } catch {
      return;
    }
    if (claimTouch3DHint(storage)) setVisible(true);
  }, [active]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(dismiss, TOUCH_3D_HINT_MS);
    return () => window.clearTimeout(timer);
  }, [visible, dismiss]);

  return { visible: active && visible, dismiss };
}
