import { useSyncExternalStore } from "react";

type CanvasLike = Pick<HTMLCanvasElement, "getContext">;

/** `true` når WebGL virker, men tegnes av prosessoren i stedet for et grafikkort. */
export function detectSoftwareRendering(createCanvas: () => CanvasLike): boolean {
  const probe = (failIfMajorPerformanceCaveat: boolean) => {
    try {
      const context = createCanvas().getContext("webgl2", { failIfMajorPerformanceCaveat });
      (context as WebGL2RenderingContext | null)
        ?.getExtension("WEBGL_lose_context")
        ?.loseContext();
      return context !== null;
    } catch {
      return false;
    }
  };
  return !probe(true) && probe(false);
}

let detected: boolean | null = null;

const subscribe = () => () => {};
const getServerSnapshot = () => false;

function getSnapshot(): boolean {
  detected ??= detectSoftwareRendering(() => document.createElement("canvas"));
  return detected;
}

export function useSoftwareRendering(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
