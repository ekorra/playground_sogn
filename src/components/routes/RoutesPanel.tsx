"use client";

import { type Dispatch, type FormEvent, useId, useRef, useState } from "react";
import { AVALANCHE_DISCLAIMER } from "@/config/avalanche";
import { FEATURES } from "@/config/features";
import { ElevationProfileChart } from "@/components/routes/ElevationProfileChart";
import { RouteTimeEstimate } from "@/components/routes/RouteTimeEstimate";
import { TerrainWarning } from "@/components/routes/TerrainWarning";
import { Icon } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusNote } from "@/components/ui/StatusNote";
import type { ElevationProfileState } from "@/hooks/useElevationProfile";
import { useIsCoarsePointer } from "@/hooks/useMediaQuery";
import type { RouteSuggestionState } from "@/hooks/useRouteSuggestion";
import type { TerrainCheckState } from "@/hooks/useTerrainCheck";
import { formatDateTimeOslo, formatNumber } from "@/lib/format";
import {
  ROUTE_MAX_POINTS,
  ROUTE_NAME_MAX_LENGTH,
  normalizeRouteName,
  routeLengthKm,
  type RoutePoint,
  type SavedRoute,
} from "@/lib/preferences/routes";
import type {
  RouteDrawMode,
  RouteEditorAction,
  RouteEditorState,
} from "@/lib/routes/editor";
import { GPX_MIME_TYPE, buildGpx, gpxFileName, type RouteContent } from "@/lib/routes/gpx";
import { buildShareLink } from "@/lib/routes/share-link";
import { SUGGEST_MAX_KM, type SuggestError } from "@/lib/routes/suggest";
import { joinClasses } from "@/lib/ui/primitives";

export interface RoutesPanelProps {
  readonly routes: readonly SavedRoute[];
  readonly shownRouteId: string | null;
  readonly deletedRoute: SavedRoute | null;
  readonly error: string | null;
  readonly notice: string | null;
  /** Rute fra en delt lenke. Den er ikke lagret. */
  readonly sharedRoute: RouteContent | null;
  readonly editor: RouteEditorState;
  readonly dispatch: Dispatch<RouteEditorAction>;
  readonly mode: RouteDrawMode;
  readonly onChangeMode: (mode: RouteDrawMode) => void;
  /** Ruteforslag er slått på (Spec 24). */
  readonly canSuggest: boolean;
  readonly suggestion: RouteSuggestionState;
  readonly onStart: (route?: SavedRoute, mode?: RouteDrawMode) => void;
  readonly onCancel: () => void;
  /** Gir `false` når ruta ikke ble lagret. */
  readonly onSave: (name: string) => boolean;
  readonly onRename: (route: SavedRoute, name: string) => boolean;
  readonly onDelete: (route: SavedRoute) => void;
  readonly onUndoDelete: () => void;
  readonly onShow: (route: SavedRoute) => void;
  readonly onClose: () => void;
  readonly onImport: (file: File) => void;
  readonly onSaveShared: () => void;
  readonly onCloseShared: () => void;
  /** Høyder for ruta som tegnes eller vises. */
  readonly elevation: ElevationProfileState;
  /** Skredterreng langs den samme ruta. */
  readonly terrain: TerrainCheckState;
  readonly onShowForecast: () => void;
  readonly onHighlight: (point: RoutePoint | null) => void;
}

const BUTTON_BASE =
  "ui-focus-ring inline-flex min-h-11 cursor-pointer items-center justify-center rounded-button border px-3 text-sm font-semibold transition-colors motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-50 lg:min-h-10";
const PRIMARY = `${BUTTON_BASE} border-ink bg-ink text-surface hover:opacity-90`;
const SECONDARY = `${BUTTON_BASE} border-outline bg-fill text-ink hover:bg-fill-strong`;

const SUGGEST_ERRORS: Readonly<Record<SuggestError, string>> = {
  "too-far": `Det er for langt til punktet. Sett det høyst ${SUGGEST_MAX_KM} km fra det forrige.`,
  "missing-data":
    "Vi mangler terrengdata for området, så vi lager ikke noe forslag. Prøv igjen, eller tegn ruta selv.",
  "no-route":
    "Vi fant ingen vei dit. Et av punktene kan ligge i sjøen. Prøv et annet sted.",
  "too-many-points": "Ruta har ikke plass til forslaget. Lagre den og start en ny.",
};

function formatLength(points: readonly RoutePoint[]): string {
  return formatNumber(routeLengthKm(points), 1, "km");
}

function NameForm({
  initialName,
  onSubmit,
  onCancel,
}: {
  readonly initialName: string;
  readonly onSubmit: (name: string) => void;
  readonly onCancel: () => void;
}) {
  const inputId = useId();
  const [name, setName] = useState(initialName);
  const valid = normalizeRouteName(name) !== null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (valid) onSubmit(name);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-semibold text-ink">
        Navn på ruta
      </label>
      <input
        id={inputId}
        type="text"
        autoFocus
        autoComplete="off"
        maxLength={ROUTE_NAME_MAX_LENGTH}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          onCancel();
        }}
        className="ui-focus-ring min-h-11 w-full rounded-control border border-outline bg-surface px-3 text-base text-ink lg:min-h-10 lg:text-sm"
      />
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className={`${SECONDARY} flex-1`}>
          Tilbake
        </button>
        <button type="submit" disabled={!valid} className={`${PRIMARY} flex-1`}>
          Lagre
        </button>
      </div>
    </form>
  );
}

function DrawingTools({
  editor,
  error,
  sharedRoute,
  dispatch,
  mode,
  onChangeMode,
  canSuggest,
  suggestion,
  onSave,
  onCancel,
  elevation,
  terrain,
  onHighlight,
}: Pick<
  RoutesPanelProps,
  | "editor"
  | "error"
  | "sharedRoute"
  | "dispatch"
  | "mode"
  | "onChangeMode"
  | "canSuggest"
  | "suggestion"
  | "onSave"
  | "onCancel"
  | "elevation"
  | "terrain"
  | "onHighlight"
>) {
  const [step, setStep] = useState<"draw" | "name" | "confirmCancel">("draw");
  const { points, selectedIndex, editingId, name, restored } = editor;
  const isCoarsePointer = useIsCoarsePointer();
  const full = points.length >= ROUTE_MAX_POINTS;

  // Forbeholdene skal følge forslaget også når brukeren tegner videre på en annen måte.
  const [suggestUsed, setSuggestUsed] = useState(mode === "suggest");
  const exposed =
    terrain.result !== null && terrain.result.steepM + terrain.result.runoutM > 0;
  const suggesting = suggestion.status === "loading";
  const hint = suggesting
    ? `Finner en rute … ${Math.round(suggestion.progress * 100)} %`
    : full
      ? `Ruta har ${ROUTE_MAX_POINTS} punkter, som er det meste den kan ha.`
      : selectedIndex !== null
        ? `Punkt ${selectedIndex + 1} er valgt. Dra det for å flytte det.`
        : mode === "freehand"
          ? isCoarsePointer
            ? "Dra i kartet for å tegne. Flytt kartet med to fingre."
            : "Dra i kartet for å tegne. Hold Space for å flytte kartet."
          : mode === "suggest"
            ? points.length === 0
              ? "Trykk i kartet der ruta skal starte."
              : points.length === 1
                ? "Trykk der ruta skal gå. Appen foreslår veien."
                : exposed && suggestion.avoidTerrain
                  ? "Ruta går fortsatt gjennom skredterreng. Trykk på neste sted, eller dra punktene."
                  : "Trykk på neste sted, eller dra punktene for å endre ruta."
            : points.length === 0
              ? "Trykk i kartet for å sette første punkt."
              : points.length === 1
                ? "Trykk i kartet for å fortsette ruta."
                : "Trykk for å fortsette. Dra punktene for å endre ruta.";

  const handleSaveClick = () => {
    if (editingId && normalizeRouteName(name)) {
      onSave(name);
    } else {
      setStep("name");
    }
  };

  return (
    <div data-testid="route-drawing-tools" className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 truncate text-base font-bold text-ink">
          {editingId ? `Rediger ${name}` : "Tegn ny rute"}
        </h2>
        <div className="flex shrink-0 items-center gap-2 text-sm font-semibold text-ink">
          {/* Varselet under knappene er skjult i det lave arket på mobil. */}
          {exposed ? (
            <span className="inline-flex items-center gap-1">
              <Icon name="alert" size={16} />
              Skredterreng
            </span>
          ) : null}
          <span data-testid="route-drawing-length">{formatLength(points)}</span>
        </div>
      </div>

      {error ? <StatusNote tone="error">{error}</StatusNote> : null}
      {suggestion.error ? (
        <StatusNote tone="error">{SUGGEST_ERRORS[suggestion.error]}</StatusNote>
      ) : null}
      {sharedRoute ? (
        <p role="status" className="text-sm leading-snug text-ink">
          Den delte ruta vises når du har lagret eller avbrutt denne.
        </p>
      ) : null}

      {step === "name" ? (
        <>
          <NameForm initialName={name} onSubmit={onSave} onCancel={() => setStep("draw")} />
          <TerrainWarning terrain={terrain} />
        </>
      ) : step === "confirmCancel" ? (
        <div role="alertdialog" aria-label="Forkast endringene" className="space-y-2">
          <p className="text-sm text-ink">
            {editingId
              ? "Vil du forkaste endringene? Den lagrede ruta blir som før."
              : "Vil du forkaste ruta du har tegnet?"}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setStep("draw")}
              className={`${SECONDARY} flex-1`}
            >
              Tegn videre
            </button>
            <button type="button" onClick={onCancel} className={`${PRIMARY} flex-1`}>
              Forkast
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p role="status" className="text-sm leading-snug text-muted">
              {restored && editor.past.length === 0 && selectedIndex === null
                ? "Vi hentet fram ruta du holdt på med. "
                : ""}
              {hint}
            </p>
            {suggesting ? (
              <button
                type="button"
                onClick={suggestion.cancel}
                className={`${SECONDARY} shrink-0`}
              >
                Stopp
              </button>
            ) : selectedIndex !== null ? (
              <button
                type="button"
                onClick={() => dispatch({ type: "deleteSelected" })}
                className={`${SECONDARY} shrink-0`}
              >
                Slett punkt
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <IconButton
              label="Angre"
              icon="undo"
              size={48}
              disabled={editor.past.length === 0}
              onClick={() => dispatch({ type: "undo" })}
            />
            <IconButton
              label="Gjør om"
              icon="redo"
              size={48}
              disabled={editor.future.length === 0}
              onClick={() => dispatch({ type: "redo" })}
            />
            <SegmentedControl
              label="Tegnemåte"
              options={[
                { value: "points", label: "Punkter" },
                { value: "freehand", label: "Frihånd" },
                ...(canSuggest ? [{ value: "suggest" as const, label: "Foreslå" }] : []),
              ]}
              value={mode}
              onChange={(next) => {
                if (next === "suggest") setSuggestUsed(true);
                onChangeMode(next);
              }}
              fullWidth
              // Tre valg får bare plass på små skjermer med mindre luft.
              className="min-w-0 flex-1 [&>button]:px-1 lg:[&>button]:px-0.5 lg:[&>button]:text-[13px]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                editor.dirty && points.length >= 2 ? setStep("confirmCancel") : onCancel()
              }
              className={`${SECONDARY} flex-1`}
            >
              Avbryt
            </button>
            <button
              type="button"
              disabled={points.length < 2}
              onClick={handleSaveClick}
              className={`${PRIMARY} flex-1`}
            >
              Lagre
            </button>
          </div>
          {mode === "suggest" ? (
            <LayerSwitch
              label="Prøv å unngå skredterreng"
              checked={suggestion.avoidTerrain}
              onChange={suggestion.setAvoidTerrain}
            />
          ) : null}
          <TerrainWarning terrain={terrain} />
          <ElevationProfileChart
            elevation={elevation}
            terrain={terrain.result}
            onHighlight={onHighlight}
          />
          <RouteTimeEstimate profile={elevation.result} />
          {suggestUsed ? (
            <div className="space-y-2 border-t border-line pt-3 text-[13px] leading-snug text-muted">
              <p>
                {suggestion.avoidTerrain
                  ? "Forslaget prøver å styre unna terreng på 30 grader eller mer og utløpssoner, men kan likevel gå gjennom slikt terreng."
                  : "Forslaget tar bare hensyn til lengde og stigning, ikke til skredterreng."}{" "}
                Det tar heller ikke hensyn til vann, elver, bre, skog, små klipper eller
                dagens skredvarsel.
              </p>
              <p>{AVALANCHE_DISCLAIMER}</p>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function downloadGpx(route: RouteContent): void {
  const url = URL.createObjectURL(new Blob([buildGpx(route)], { type: GPX_MIME_TYPE }));
  const link = document.createElement("a");
  link.href = url;
  link.download = gpxFileName(route.name);
  document.body.append(link);
  link.click();
  link.remove();
  // Safari leser fila etter klikket.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function ShareTools({ route }: { readonly route: SavedRoute }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const link = buildShareLink(window.location.origin, route);
  const canShare = typeof navigator.share === "function";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link ?? "");
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <div data-testid="route-share-tools" className="space-y-2 px-3 pb-3">
      <p className="text-[13px] leading-snug text-muted">
        {link
          ? "Alle som har lenken, kan se ruta."
          : "Ruta er for lang til å deles som lenke. Last ned GPX-fila og send den i stedet."}
        {link && !FEATURES.ruter.released
          ? " Under testing må mottakeren også ha slått på ruter."
          : ""}
      </p>
      <div className="flex flex-wrap gap-2">
        {link && canShare ? (
          <button
            type="button"
            onClick={() => {
              // Avbrutt deling er ikke en feil.
              navigator.share({ title: route.name, url: link }).catch(() => {});
            }}
            className={PRIMARY}
          >
            Del lenke
          </button>
        ) : null}
        {link ? (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={canShare ? SECONDARY : PRIMARY}
          >
            Kopier lenke
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => downloadGpx(route)}
          className={link ? SECONDARY : PRIMARY}
        >
          Last ned GPX
        </button>
      </div>
      <p role="status" className="text-[13px] text-ink empty:hidden">
        {copyState === "copied" ? "Lenken er kopiert." : null}
        {copyState === "failed" ? "Lenken ble ikke kopiert. Kopier den herfra:" : null}
      </p>
      {copyState === "failed" && link ? (
        <input
          type="text"
          readOnly
          aria-label="Lenke til ruta"
          value={link}
          onFocus={(event) => event.target.select()}
          className="ui-focus-ring min-h-11 w-full rounded-control border border-outline bg-surface px-3 text-base text-ink lg:min-h-10 lg:text-sm"
        />
      ) : null}
    </div>
  );
}

function SharedRoutePreview({
  route,
  error,
  onSave,
  onClose,
  elevation,
  terrain,
  onShowForecast,
  onHighlight,
}: {
  readonly route: RouteContent;
  readonly error: string | null;
  readonly onSave: () => void;
  readonly onClose: () => void;
} & Pick<RoutesPanelProps, "elevation" | "terrain" | "onShowForecast" | "onHighlight">) {
  return (
    <div data-testid="shared-route-preview" className="space-y-3">
      <div>
        <p className="text-[13px] font-semibold text-muted">Delt rute</p>
        <h2 className="break-words text-base font-bold text-ink">{route.name}</h2>
        <p className="text-sm text-muted">{formatLength(route.points)}</p>
      </div>
      {error ? <StatusNote tone="error">{error}</StatusNote> : null}
      <p className="text-sm text-ink">Ruta er ikke lagret hos deg ennå.</p>
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className={SECONDARY}>
          Lukk
        </button>
        <button type="button" onClick={onSave} className={`${PRIMARY} flex-1`}>
          Lagre i mine ruter
        </button>
      </div>
      <TerrainWarning terrain={terrain} onShowForecast={onShowForecast} />
      <ElevationProfileChart
        elevation={elevation}
        terrain={terrain.result}
        onHighlight={onHighlight}
      />
      <RouteTimeEstimate profile={elevation.result} />
      <p className="border-t border-line pt-3 text-[13px] leading-snug text-muted">
        {AVALANCHE_DISCLAIMER}
      </p>
    </div>
  );
}

function RouteRow({
  route,
  shown,
  onShow,
  onStart,
  onRename,
  onDelete,
  elevation,
  terrain,
  onShowForecast,
  onHighlight,
}: {
  readonly route: SavedRoute;
  readonly shown: boolean;
} & Pick<
  RoutesPanelProps,
  | "onShow"
  | "onStart"
  | "onRename"
  | "onDelete"
  | "elevation"
  | "terrain"
  | "onShowForecast"
  | "onHighlight"
>) {
  const [renaming, setRenaming] = useState(false);
  const [sharing, setSharing] = useState(false);

  if (renaming) {
    return (
      <li className="rounded-control border border-line p-3">
        <NameForm
          initialName={route.name}
          onSubmit={(name) => {
            if (onRename(route, name)) setRenaming(false);
          }}
          onCancel={() => setRenaming(false)}
        />
      </li>
    );
  }

  const action =
    "ui-focus-ring inline-flex min-h-11 cursor-pointer items-center rounded-control-sm px-2 text-sm font-semibold text-ink underline-offset-2 hover:underline lg:min-h-9";

  return (
    <li
      className={joinClasses(
        "rounded-control border",
        shown ? "border-ink bg-fill" : "border-line",
      )}
    >
      <button
        type="button"
        aria-pressed={shown}
        aria-label={`Vis ${route.name} i kartet`}
        onClick={() => onShow(route)}
        className="ui-focus-ring block w-full cursor-pointer rounded-control px-3 pt-2.5 text-left"
      >
        <span className="block break-words text-[15px] font-bold leading-snug text-ink">
          {route.name}
        </span>
        <span className="block text-[13px] text-muted">
          {formatLength(route.points)} · Endret {formatDateTimeOslo(route.updatedAt)}
        </span>
      </button>
      <div className="flex flex-wrap px-1">
        <button
          type="button"
          aria-label={`Rediger ${route.name}`}
          onClick={() => onStart(route)}
          className={action}
        >
          Rediger
        </button>
        <button
          type="button"
          aria-label={`Del ${route.name}`}
          aria-expanded={sharing}
          onClick={() => setSharing(!sharing)}
          className={action}
        >
          Del
        </button>
        <button
          type="button"
          aria-label={`Gi nytt navn til ${route.name}`}
          onClick={() => setRenaming(true)}
          className={action}
        >
          Gi nytt navn
        </button>
        <button
          type="button"
          aria-label={`Slett ${route.name}`}
          onClick={() => onDelete(route)}
          className={action}
        >
          Slett
        </button>
      </div>
      {shown ? (
        <div className="space-y-3 px-3 pb-3">
          <TerrainWarning terrain={terrain} onShowForecast={onShowForecast} />
          <ElevationProfileChart
            elevation={elevation}
            terrain={terrain.result}
            onHighlight={onHighlight}
          />
          <RouteTimeEstimate profile={elevation.result} />
        </div>
      ) : null}
      {sharing ? <ShareTools route={route} /> : null}
    </li>
  );
}

/** Rutepanelet (Spec 23): «Mine ruter» eller verktøy for tegning. */
export function RoutesPanel({
  routes,
  shownRouteId,
  deletedRoute,
  error,
  notice,
  sharedRoute,
  editor,
  dispatch,
  mode,
  onChangeMode,
  canSuggest,
  suggestion,
  onStart,
  onCancel,
  onSave,
  onRename,
  onDelete,
  onUndoDelete,
  onShow,
  onClose,
  onImport,
  onSaveShared,
  onCloseShared,
  elevation,
  terrain,
  onShowForecast,
  onHighlight,
}: RoutesPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (editor.active) {
    return (
      <DrawingTools
        editor={editor}
        error={error}
        sharedRoute={sharedRoute}
        dispatch={dispatch}
        mode={mode}
        onChangeMode={onChangeMode}
        canSuggest={canSuggest}
        suggestion={suggestion}
        onSave={onSave}
        onCancel={onCancel}
        elevation={elevation}
        terrain={terrain}
        onHighlight={onHighlight}
      />
    );
  }

  if (sharedRoute) {
    return (
      <SharedRoutePreview
        route={sharedRoute}
        error={error}
        onSave={onSaveShared}
        onClose={onCloseShared}
        elevation={elevation}
        terrain={terrain}
        onShowForecast={onShowForecast}
        onHighlight={onHighlight}
      />
    );
  }

  return (
    <div data-testid="routes-panel" className="space-y-3">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-bold text-ink">Mine ruter</h2>
        {FEATURES.ruter.released ? null : (
          <span className="rounded-control-sm bg-fill-strong px-2 py-0.5 text-xs font-semibold text-ink">
            Under testing
          </span>
        )}
        <IconButton
          label="Lukk ruter"
          icon="close"
          variant="ghost"
          onClick={onClose}
          className="ml-auto max-lg:h-11 max-lg:w-11"
        />
      </div>

      {error ? <StatusNote tone="error">{error}</StatusNote> : null}

      <div className="flex gap-2">
        <button type="button" onClick={() => onStart()} className={`${PRIMARY} flex-1`}>
          Tegn ny rute
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={SECONDARY}
        >
          Importer GPX
        </button>
        <input
          ref={fileInputRef}
          type="file"
          // Mobiler kjenner sjelden igjen .gpx, så generelle filtyper må også kunne velges.
          accept=".gpx,application/gpx+xml,application/xml,text/xml,application/octet-stream"
          aria-label="Velg GPX-fil"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Samme fil skal kunne velges på nytt.
            event.target.value = "";
            if (file) onImport(file);
          }}
        />
      </div>

      {canSuggest ? (
        <button
          type="button"
          onClick={() => onStart(undefined, "suggest")}
          className={`${SECONDARY} w-full`}
        >
          Foreslå rute
        </button>
      ) : null}

      {notice ? (
        <p role="status" className="rounded-control bg-fill px-3 py-2 text-sm text-ink">
          {notice}
        </p>
      ) : null}

      {deletedRoute ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-control bg-fill py-1 pl-3 pr-1 text-sm text-ink"
        >
          <span className="min-w-0 break-words">{deletedRoute.name} er slettet.</span>
          <button type="button" onClick={onUndoDelete} className={SECONDARY}>
            Angre
          </button>
        </div>
      ) : null}

      {routes.length > 0 ? (
        <ul className="space-y-2">
          {routes.map((route) => (
            <RouteRow
              key={route.id}
              route={route}
              shown={route.id === shownRouteId}
              onShow={onShow}
              onStart={onStart}
              onRename={onRename}
              onDelete={onDelete}
              elevation={elevation}
              terrain={terrain}
              onShowForecast={onShowForecast}
              onHighlight={onHighlight}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Du har ingen lagrede ruter ennå.</p>
      )}

      <p className="text-[13px] leading-snug text-muted">
        Rutene er bare lagret i denne nettleseren.
        {routes.length > 0 ? " Ta vare på en rute som GPX-fil under «Del»." : ""}
      </p>
      <p className="border-t border-line pt-3 text-[13px] leading-snug text-muted">
        {AVALANCHE_DISCLAIMER}
      </p>
    </div>
  );
}
