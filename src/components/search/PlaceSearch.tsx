"use client";

import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { PLACES_ATTRIBUTION, PLACES_MIN_QUERY_LENGTH } from "@/config/places";
import {
  type PlaceResult,
  type PlaceSearchResponse,
  formatPlaceOptionMeta,
  getPlaceSpotId,
  searchLocalSkiSpots,
  splitMatchHighlight,
} from "@/lib/places/search";
import { useFavorites } from "@/hooks/useFavorites";
import { favoriteToPlaceResult, sortFavorites } from "@/lib/preferences/favorites";
import { joinClasses } from "@/lib/ui/primitives";
import { Icon } from "@/components/ui/Icon";

const DEBOUNCE_MS = 250;

export interface PlaceSearchProps {
  readonly variant: "desktop" | "mobile";
  readonly onSelectPlace: (place: PlaceResult) => void;
}

type SearchStatus = "idle" | "too-short" | "loading" | "done" | "error";

function SearchGlyph({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={20}
      height={20}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={joinClasses("shrink-0", className)}
    >
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

/**
 * Stedssøk etter WAI-ARIA APG combobox-mønsteret (Spec 15, task-030):
 * - Web: felt i panelhodet med nedtrekksliste over innholdet.
 * - Mobil: knapp i topplinjen som åpner fullskjerms søkevisning slik at
 *   tastaturet ikke skjuler treffene (`16px` input-skrift, `inputMode="search"`).
 * - 250 ms debounce, `AbortController`, ingen kall under 2 tegn.
 * - Tomt felt med fokus viser de sju lokale skistedene.
 */
export function PlaceSearch({ variant, onSelectPlace }: PlaceSearchProps) {
  const inputId = useId();
  const listboxId = useId();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const restoreFocusOnCloseRef = useRef(false);

  const [query, setQuery] = useState("");
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [visualHeight, setVisualHeight] = useState<number | null>(null);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const { favorites, findFavorite, toggleFavorite } = useFavorites();
  const defaultSpots = useMemo(
    () => sortFavorites(favorites).map(favoriteToPlaceResult),
    [favorites],
  );
  const [searchResults, setResults] = useState<readonly PlaceResult[]>([]);
  const [stale, setStale] = useState(false);
  const [degraded, setDegraded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);

  const isOpen = variant === "mobile" ? mobileOpen : desktopOpen;
  const trimmedQuery = query.trim();
  // Tomt felt viser brukerens favoritter (Spec 21); ellers søketreffene.
  const showingFavorites = trimmedQuery.length === 0 && status === "idle";
  const results = showingFavorites ? defaultSpots : searchResults;

  const cancelPendingRequest = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingRequest();
    };
  }, [cancelPendingRequest]);

  // Lukk nedtrekk på web ved klikk utenfor søkefeltet.
  useEffect(() => {
    if (variant !== "desktop" || !desktopOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        containerRef.current &&
        !containerRef.current.contains(target)
      ) {
        setDesktopOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [variant, desktopOpen]);

  // Fokusstyring og `visualViewport`-tilpasning for fullskjerms mobilvisning.
  useEffect(() => {
    if (variant !== "mobile") return;

    if (!mobileOpen) {
      if (restoreFocusOnCloseRef.current) {
        restoreFocusOnCloseRef.current = false;
        mobileTriggerRef.current?.focus();
      }
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const vv = window.visualViewport;
    if (!vv) {
      return () => window.cancelAnimationFrame(rafId);
    }

    const syncHeight = () => {
      setVisualHeight(Math.round(vv.height));
    };
    syncHeight();
    vv.addEventListener("resize", syncHeight);
    vv.addEventListener("scroll", syncHeight);

    return () => {
      window.cancelAnimationFrame(rafId);
      vv.removeEventListener("resize", syncHeight);
      vv.removeEventListener("scroll", syncHeight);
    };
  }, [variant, mobileOpen]);

  const executeRemoteSearch = useCallback(async (searchText: string) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    setStatus("loading");
    setErrorMessage(null);
    setDegraded(false);
    setStale(false);

    try {
      const response = await fetch(
        `/api/places?q=${encodeURIComponent(searchText)}`,
        {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        },
      );

      if (requestIdRef.current !== requestId) return;

      if (!response.ok) {
        const localFallback = searchLocalSkiSpots(searchText);
        if (localFallback.length > 0) {
          setResults(localFallback);
          setStale(true);
          setDegraded(true);
          setErrorMessage(null);
          setStatus("done");
          setActiveIndex(-1);
          return;
        }
        let apiError = "Kunne ikke søke i Kartverkets stedsnavn akkurat nå.";
        try {
          const payload = (await response.json()) as { error?: unknown };
          if (typeof payload.error === "string" && payload.error.trim().length > 0) {
            apiError = payload.error;
          }
        } catch {
          // Behold standard feilmelding.
        }
        setResults([]);
        setErrorMessage(apiError);
        setStatus("error");
        setActiveIndex(-1);
        return;
      }

      const payload = (await response.json()) as PlaceSearchResponse;
      if (requestIdRef.current !== requestId) return;

      const nextResults = Array.isArray(payload.results) ? payload.results : [];
      setResults(nextResults);
      setStale(Boolean(payload.stale));
      setDegraded(Boolean(payload.degraded));
      setErrorMessage(null);
      setStatus("done");
      setActiveIndex(-1);
    } catch (error) {
      if (controller.signal.aborted || requestIdRef.current !== requestId) {
        return;
      }
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      const localFallback = searchLocalSkiSpots(searchText);
      if (localFallback.length > 0) {
        setResults(localFallback);
        setStale(true);
        setDegraded(true);
        setErrorMessage(null);
        setStatus("done");
        setActiveIndex(-1);
        return;
      }
      setResults([]);
      setErrorMessage("Kunne ikke søke i Kartverkets stedsnavn akkurat nå.");
      setStatus("error");
      setActiveIndex(-1);
    }
  }, []);

  const scheduleSearch = useCallback(
    (rawValue: string) => {
      cancelPendingRequest();
      const trimmed = rawValue.trim();

      if (trimmed.length === 0) {
        requestIdRef.current += 1;
        setResults(defaultSpots);
        setStatus("idle");
        setStale(false);
        setDegraded(false);
        setErrorMessage(null);
        setActiveIndex(-1);
        return;
      }

      if (trimmed.length < PLACES_MIN_QUERY_LENGTH) {
        requestIdRef.current += 1;
        setResults([]);
        setStatus("too-short");
        setStale(false);
        setDegraded(false);
        setErrorMessage(null);
        setActiveIndex(-1);
        return;
      }

      setStatus("loading");
      setErrorMessage(null);
      setStale(false);
      setDegraded(false);
      setActiveIndex(-1);

      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        void executeRemoteSearch(trimmed);
      }, DEBOUNCE_MS);
    },
    [cancelPendingRequest, defaultSpots, executeRemoteSearch],
  );

  const handleQueryChange = (nextValue: string) => {
    setQuery(nextValue);
    if (variant === "desktop") {
      setDesktopOpen(true);
    }
    scheduleSearch(nextValue);
  };

  const handleDesktopFocus = () => {
    setDesktopOpen(true);
    if (trimmedQuery.length === 0 && status !== "idle") {
      setResults(defaultSpots);
      setStatus("idle");
    }
  };

  const closeMobileOverlay = useCallback(
    (restoreFocus: boolean) => {
      cancelPendingRequest();
      restoreFocusOnCloseRef.current = restoreFocus;
      setMobileOpen(false);
      setVisualHeight(null);
      setActiveIndex(-1);
    },
    [cancelPendingRequest],
  );

  const handleClear = () => {
    cancelPendingRequest();
    requestIdRef.current += 1;
    setQuery("");
    setResults(defaultSpots);
    setStatus("idle");
    setStale(false);
    setDegraded(false);
    setErrorMessage(null);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleRetry = () => {
    if (trimmedQuery.length >= PLACES_MIN_QUERY_LENGTH) {
      void executeRemoteSearch(trimmedQuery);
    }
  };

  const isFav = (place: PlaceResult): boolean =>
    findFavorite({
      id: getPlaceSpotId(place) ?? place.id,
      lat: place.lat,
      lng: place.lon,
    }) !== null;

  const handleToggleFavorite = (
    event: { stopPropagation: () => void; preventDefault: () => void },
    place: PlaceResult,
  ) => {
    event.stopPropagation();
    event.preventDefault();
    toggleFavorite({
      id: getPlaceSpotId(place) ?? place.id,
      name: place.name,
      lat: place.lat,
      lng: place.lon,
      elevationM: place.elevationM,
      source: "search",
    });
  };

  const handleSelectOption = (place: PlaceResult) => {
    cancelPendingRequest();
    requestIdRef.current += 1;
    setQuery(place.name);
    setActiveIndex(-1);
    if (variant === "mobile") {
      closeMobileOverlay(false);
    } else {
      setDesktopOpen(false);
    }
    onSelectPlace(place);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) {
        if (variant === "desktop") setDesktopOpen(true);
        return;
      }
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        if (variant === "desktop") setDesktopOpen(true);
        return;
      }
      if (results.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
      return;
    }

    if (event.key === "Enter") {
      if (isOpen && results.length > 0) {
        event.preventDefault();
        const target = activeIndex >= 0 ? results[activeIndex] : results[0];
        if (target) {
          handleSelectOption(target);
        }
      }
      return;
    }

    if (event.key === "Escape") {
      if (isOpen) {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopPropagation();
        if (variant === "mobile") {
          closeMobileOverlay(true);
        } else {
          setDesktopOpen(false);
          setActiveIndex(-1);
        }
      }
    }
  };

  const activeOptionId =
    isOpen && activeIndex >= 0 && activeIndex < results.length
      ? `${listboxId}-opt-${activeIndex}`
      : undefined;

  const liveAnnouncement = useMemo(() => {
    if (!isOpen) return "";
    if (status === "too-short") {
      return `Skriv minst ${PLACES_MIN_QUERY_LENGTH} tegn for å søke.`;
    }
    if (status === "loading") {
      return "Søker etter steder…";
    }
    if (status === "error") {
      return errorMessage ?? "Kunne ikke søke akkurat nå.";
    }
    if (status === "idle") {
      return `Viser ${results.length} foreslåtte skisteder.`;
    }
    if (results.length === 0) {
      return "Fant ingen steder i Sogndal-området.";
    }
    const base = `Fant ${results.length} ${results.length === 1 ? "treff" : "treff"} for ${trimmedQuery}.`;
    if (degraded) {
      return `${base} Viser lokale skisteder fordi Kartverket ikke svarer.`;
    }
    if (stale) {
      return `${base} Viser tidligere hentede treff.`;
    }
    return base;
  }, [isOpen, status, errorMessage, results.length, trimmedQuery, degraded, stale]);

  const renderResultsContent = () => {
    const showDefaultHeader = status === "idle" && results.length > 0;
    const noticeText = degraded
      ? "Viser lokale skisteder. Kartverket svarte ikke akkurat nå."
      : stale
        ? "Viser tidligere hentede treff."
        : null;

    return (
      <div className="flex flex-col">
        {noticeText ? (
          <div className="flex items-start gap-2 border-b border-line bg-fill px-3 py-2 text-xs text-ink">
            <Icon name="alert" size={14} className="mt-0.5 text-muted" />
            <span>{noticeText}</span>
          </div>
        ) : null}

        {status === "too-short" ? (
          <p className="px-3 py-3 text-[13px] text-muted">
            Skriv minst {PLACES_MIN_QUERY_LENGTH} tegn for å søke.
          </p>
        ) : null}

        {status === "loading" ? (
          <p className="px-3 py-3 text-[13px] text-muted">Søker…</p>
        ) : null}

        {status === "error" ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-2 bg-fill px-3 py-3 text-[13px] text-ink"
          >
            <div className="flex items-start gap-2">
              <Icon name="alert" size={16} className="mt-0.5 text-muted" />
              <span>{errorMessage ?? "Kunne ikke søke i Kartverkets stedsnavn akkurat nå."}</span>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className="ui-focus-ring inline-flex min-h-11 lg:min-h-9 cursor-pointer items-center rounded-control-sm border border-outline bg-surface px-3 text-[13px] font-semibold text-ink hover:bg-fill-strong"
            >
              Prøv igjen
            </button>
          </div>
        ) : null}

        {status === "done" && results.length === 0 ? (
          <p className="px-3 py-3 text-[13px] text-muted">
            Fant ingen steder i Sogndal-området.
          </p>
        ) : null}

        {results.length > 0 && (status === "idle" || status === "done") ? (
          <>
            {showDefaultHeader ? (
              <p className="px-3 pb-1 pt-2.5 text-xs font-semibold text-muted">
                Favoritter
              </p>
            ) : null}
            <ul
              id={listboxId}
              role="listbox"
              aria-label="Søketreff"
              className="divide-y divide-line"
            >
              {results.map((place, index) => {
                const isActive = activeIndex === index;
                const highlightParts =
                  trimmedQuery.length > 0
                    ? splitMatchHighlight(place.name, trimmedQuery)
                    : [{ text: place.name, match: false }];

                return (
                  <li
                    key={place.id}
                    id={`${listboxId}-opt-${index}`}
                    role="option"
                    aria-selected={isActive}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => handleSelectOption(place)}
                    className={joinClasses(
                      "relative flex min-h-12 cursor-pointer flex-col justify-center px-3 py-2.5 pr-14 transition-colors motion-reduce:transition-none",
                      isActive ? "bg-fill-strong" : "bg-surface hover:bg-fill",
                    )}
                  >
                    <span className="text-[15px] leading-snug text-ink">
                      {highlightParts.map((part, partIdx) =>
                        part.match ? (
                          <strong key={partIdx} className="font-extrabold">
                            {part.text}
                          </strong>
                        ) : (
                          <span key={partIdx} className="font-medium">
                            {part.text}
                          </span>
                        ),
                      )}
                    </span>
                    <span className="text-[13px] leading-snug text-muted">
                      {formatPlaceOptionMeta(place, results)}
                    </span>
                    {/*
                      Stjernen er bevisst ikke fokuserbar: knapper inne i `role="option"`
                      bryter `nested-interactive` (axe). Tastaturbrukere lagrer favoritt via
                      stjernen i punktkortet som åpnes når treffet velges.
                    */}
                    <span
                      aria-hidden="true"
                      title={
                        isFav(place)
                          ? `Fjern ${place.name} fra favoritter`
                          : `Lagre ${place.name} som favoritt`
                      }
                      data-testid="place-favorite-star"
                      onClick={(event) => handleToggleFavorite(event, place)}
                      className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-button text-[20px] leading-none text-ink hover:bg-fill-strong"
                    >
                      {isFav(place) ? "★" : "☆"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}

        <div className="border-t border-line bg-ground px-3 py-1.5 text-xs text-muted">
          {PLACES_ATTRIBUTION}
        </div>
      </div>
    );
  };

  const renderComboboxInput = (isMobileOverlay: boolean) => {
    const showListbox =
      isOpen &&
      results.length > 0 &&
      (status === "idle" || status === "done");

    return (
      <div
        className={joinClasses(
          "flex w-full items-center gap-2 rounded-control border bg-fill px-3 transition-colors motion-reduce:transition-none",
          isMobileOverlay ? "min-h-12" : "min-h-10",
          isOpen
            ? "border-ink bg-surface"
            : "border-line focus-within:border-ink focus-within:bg-surface",
        )}
      >
        <SearchGlyph className="text-muted" />
        <label htmlFor={inputId} className="sr-only">
          Søk etter topp eller sted
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showListbox}
          aria-controls={showListbox ? listboxId : undefined}
          aria-activedescendant={showListbox ? activeOptionId : undefined}
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          onFocus={isMobileOverlay ? undefined : handleDesktopFocus}
          onKeyDown={handleKeyDown}
          placeholder="Søk etter topp eller sted"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={joinClasses(
            "min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden",
            isMobileOverlay ? "text-base leading-normal" : "text-base lg:text-[15px]",
          )}
        />
        {query.length > 0 ? (
          <button
            type="button"
            aria-label="Tøm søk"
            onMouseDown={(event) => event.preventDefault()}
            onClick={handleClear}
            className="ui-focus-ring inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-control-sm text-muted hover:bg-fill hover:text-ink"
          >
            <Icon name="close" size={16} />
          </button>
        ) : null}
      </div>
    );
  };

  if (variant === "mobile") {
    return (
      <div role="search" aria-label="Søk etter sted" className="w-full">
        <button
          ref={mobileTriggerRef}
          type="button"
          onClick={() => {
            setMobileOpen(true);
            if (trimmedQuery.length === 0 && status !== "idle") {
              setResults(defaultSpots);
              setStatus("idle");
            }
          }}
          aria-label={
            trimmedQuery
              ? `Søk etter topp eller sted: ${trimmedQuery}`
              : "Søk etter topp eller sted"
          }
          aria-haspopup="dialog"
          aria-expanded={mobileOpen}
          className="ui-focus-ring flex h-12 w-full cursor-pointer items-center gap-2.5 rounded-button border border-line bg-surface/95 px-3.5 text-left text-[15px] text-muted shadow-map-control backdrop-blur-sm hover:bg-fill"
        >
          <SearchGlyph className="text-muted" />
          <span className="min-w-0 flex-1 truncate">
            {trimmedQuery || "Søk etter topp eller sted"}
          </span>
        </button>

        {mobileOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Stedssøk"
            style={visualHeight ? { height: `${visualHeight}px` } : undefined}
            className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] flex-col bg-surface pt-[env(safe-area-inset-top)] text-ink"
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2.5">
              <button
                type="button"
                aria-label="Lukk søk"
                onClick={() => closeMobileOverlay(true)}
                className="ui-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-button text-ink hover:bg-fill"
              >
                <Icon name="chevron-left" size={22} />
              </button>
              <div className="min-w-0 flex-1">{renderComboboxInput(true)}</div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
              {renderResultsContent()}
            </div>

            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="sr-only"
            >
              {liveAnnouncement}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="search"
      aria-label="Søk etter sted"
      className="relative z-40 w-full"
    >
      {renderComboboxInput(false)}

      {desktopOpen ? (
        <div className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-[min(60dvh,420px)] overflow-y-auto overscroll-contain rounded-control border border-line bg-surface shadow-map-card">
          {renderResultsContent()}
        </div>
      ) : null}

      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>
    </div>
  );
}
