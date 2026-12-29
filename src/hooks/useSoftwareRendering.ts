import { useSyncExternalStore } from "react";

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|microsoft basic render/i;

/** `true` når navnet på WebGL-tegneren viser at prosessoren tegner, ikke et grafikkort. */
export function isSoftwareRenderer(renderer: string): boolean {
  return SOFTWARE_RENDERER.test(renderer);
}

// `failIfMajorPerformanceCaveat` kan ikke brukes: SwiftShader i Chromium godtar den.
function readRendererName(): string {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return String(name ?? "");
  } catch {
    return "";
  }
}

let detected: boolean | null = null;

const subscribe = () => () => {};
const getServerSnapshot = () => false;

function getSnapshot(): boolean {
  detected ??= isSoftwareRenderer(readRendererName());
  return detected;
}

export function useSoftwareRendering(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
