import type maplibregl from "maplibre-gl";
import { computeOrbitDragCamera } from "@/lib/map/terrain-3d";

export interface BindOrbitDragCallbacks {
  readonly onDragStateChange: (dragging: boolean) => void;
  readonly onContinuousMotionChange: (active: boolean) => void;
  readonly onSuppressNextClick: () => void;
  readonly onCommitCamera: () => void;
}

/**
 * Binder venstreklikk-draing («Roter & vipp») på kartets canvas i 3D-modus
 * og returnerer opprydningsfunksjon som gjenoppretter `dragPan`.
 */
export function bindOrbitDrag(
  map: maplibregl.Map,
  callbacks: BindOrbitDragCallbacks,
): () => void {
  map.dragPan.disable();
  const canvas = map.getCanvas();
  let activePointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let moved = false;

  const finishDrag = (shouldCommit: boolean) => {
    const pointerId = activePointerId;
    activePointerId = null;
    if (pointerId !== null) {
      try {
        if (canvas.hasPointerCapture?.(pointerId)) {
          canvas.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignorer hvis pointer capture allerede er frigjort
      }
    }
    const didMove = moved;
    moved = false;
    callbacks.onDragStateChange(false);
    if (didMove) {
      callbacks.onContinuousMotionChange(false);
      callbacks.onSuppressNextClick();
      if (shouldCommit) {
        callbacks.onCommitCamera();
      }
    }
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (activePointerId !== null) {
      finishDrag(true);
      return;
    }
    if (
      event.pointerType === "touch" ||
      !event.isPrimary ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    activePointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastX = event.clientX;
    lastY = event.clientY;
    moved = false;
    try {
      canvas.setPointerCapture?.(event.pointerId);
    } catch {
      // Ignorer hvis nettleser avviser pointer capture
    }
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (activePointerId !== event.pointerId) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;

    if (!moved && Math.hypot(event.clientX - startX, event.clientY - startY) > 4) {
      moved = true;
      callbacks.onContinuousMotionChange(true);
      callbacks.onDragStateChange(true);
    }

    if (!moved) return;
    const next = computeOrbitDragCamera(
      { bearing: map.getBearing(), pitch: map.getPitch() },
      { dx, dy },
    );
    map.jumpTo({ bearing: next.bearing, pitch: next.pitch });
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (activePointerId !== event.pointerId) return;
    finishDrag(true);
  };

  const handlePointerCancel = (event: PointerEvent) => {
    if (activePointerId !== event.pointerId) return;
    finishDrag(true);
  };

  canvas.addEventListener("pointerdown", handlePointerDown);
  canvas.addEventListener("pointermove", handlePointerMove);
  canvas.addEventListener("pointerup", handlePointerUp);
  canvas.addEventListener("pointercancel", handlePointerCancel);

  return () => {
    canvas.removeEventListener("pointerdown", handlePointerDown);
    canvas.removeEventListener("pointermove", handlePointerMove);
    canvas.removeEventListener("pointerup", handlePointerUp);
    canvas.removeEventListener("pointercancel", handlePointerCancel);
    finishDrag(false);
    map.dragPan.enable();
  };
}
