/** Hvor lenge vi venter på vår egen server før kilden også spørres direkte. */
export const DIRECT_FALLBACK_DELAY_MS = 2_500;
const DIRECT_TIMEOUT_MS = 10_000;

export interface DirectFallbackOptions<T> {
  readonly signal: AbortSignal;
  readonly fromServer: (signal: AbortSignal) => Promise<T>;
  readonly fromSource: (signal: AbortSignal) => Promise<T>;
  readonly isStale: (value: T) => boolean;
}

/**
 * Henter fra egen server, med kilden direkte som reserve når serveren feiler,
 * svarer med utdaterte data eller bruker for lang tid. Første ferske svar vinner.
 * Et utdatert serversvar brukes bare hvis kilden heller ikke svarer direkte.
 */
export function loadWithDirectFallback<T>({
  signal,
  fromServer,
  fromSource,
  isStale,
}: DirectFallbackOptions<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const requests = new AbortController();
    let settled = false;
    let directStarted = false;
    let directFailed = false;
    let serverFailure: { readonly error: unknown } | null = null;
    let staleResult: { readonly value: T } | null = null;
    let directTimeout: ReturnType<typeof setTimeout> | undefined;

    const finish = (complete: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(fallbackTimer);
      clearTimeout(directTimeout);
      signal.removeEventListener("abort", handleAbort);
      requests.abort();
      complete();
    };
    const handleAbort = () =>
      finish(() => reject(new DOMException("Avbrutt", "AbortError")));

    const settleIfBothAnswered = () => {
      if (!directFailed) return;
      if (staleResult) {
        const { value } = staleResult;
        finish(() => resolve(value));
      } else if (serverFailure) {
        const { error } = serverFailure;
        finish(() => reject(error));
      }
    };

    const startDirect = () => {
      if (settled || directStarted) return;
      directStarted = true;
      const direct = new AbortController();
      requests.signal.addEventListener("abort", () => direct.abort());
      directTimeout = setTimeout(() => direct.abort(), DIRECT_TIMEOUT_MS);
      fromSource(direct.signal).then(
        (value) => finish(() => resolve(value)),
        () => {
          directFailed = true;
          settleIfBothAnswered();
        },
      );
    };

    const fallbackTimer = setTimeout(startDirect, DIRECT_FALLBACK_DELAY_MS);

    if (signal.aborted) {
      handleAbort();
      return;
    }
    signal.addEventListener("abort", handleAbort);

    fromServer(requests.signal).then(
      (value) => {
        if (!isStale(value)) {
          finish(() => resolve(value));
          return;
        }
        staleResult = { value };
        startDirect();
        settleIfBothAnswered();
      },
      (error: unknown) => {
        serverFailure = { error };
        startDirect();
        settleIfBothAnswered();
      },
    );
  });
}
