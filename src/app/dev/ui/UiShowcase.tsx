"use client";

import { useState } from "react";
import { DANGER_LEVEL_META } from "@/config/avalanche";
import { Card } from "@/components/ui/Card";
import { DangerBadge } from "@/components/ui/DangerBadge";
import { Icon, type IconName } from "@/components/ui/Icon";
import { IconButton } from "@/components/ui/IconButton";
import { LayerSwitch } from "@/components/ui/LayerSwitch";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatusNote } from "@/components/ui/StatusNote";
import {
  DANGER_BADGE_SIZES,
  EXTRA_ICON_PATHS,
  SPEC_ICON_PATHS,
} from "@/lib/ui/primitives";
import {
  COLOR_TOKENS,
  TOKEN_CSS_VARS,
  formatContrastRatio,
  getContrastRatio,
  type ColorTokenName,
} from "@/lib/ui/tokens";
import type { AvalancheDangerLevel } from "@/types/avalanche";

const TOKEN_DISPLAY_ORDER: readonly {
  readonly key: ColorTokenName;
  readonly utility: string;
  readonly usage: string;
  readonly compareBg: ColorTokenName;
}[] = [
  {
    key: "ink",
    utility: "bg-ink / text-ink",
    usage: "Tekst, temameny, valgt tilstand",
    compareBg: "surface",
  },
  {
    key: "surface",
    utility: "bg-surface / text-surface",
    usage: "Paneler, kort, knapper på kartet",
    compareBg: "ink",
  },
  {
    key: "ground",
    utility: "bg-ground",
    usage: "Sidebakgrunn",
    compareBg: "ink",
  },
  {
    key: "fill",
    utility: "bg-fill",
    usage: "Søkefelt, uvalgte segmenter, sekundærknapper",
    compareBg: "ink",
  },
  {
    key: "fillStrong",
    utility: "bg-fill-strong",
    usage: "Tom faregrad, kompassrose",
    compareBg: "ink",
  },
  {
    key: "line",
    utility: "border-line",
    usage: "Skillelinjer (kun dekor)",
    compareBg: "surface",
  },
  {
    key: "outline",
    utility: "border-outline",
    usage: "Kant på kontroller, bryter i av-stilling",
    compareBg: "surface",
  },
  {
    key: "muted",
    utility: "text-muted",
    usage: "Sekundærtekst",
    compareBg: "surface",
  },
  {
    key: "onInkMuted",
    utility: "text-on-ink-muted",
    usage: "Uvalgte temaer i menyen",
    compareBg: "ink",
  },
  {
    key: "snowPast",
    utility: "bg-snow-past",
    usage: "Søyler for beregnet snødybde",
    compareBg: "surface",
  },
  {
    key: "snowForecast",
    utility: "bg-snow-forecast border-snow-past",
    usage: "Søyler for prognose (med kant #2C8FBF)",
    compareBg: "ink",
  },
];

const SPEC_ICONS = Object.keys(SPEC_ICON_PATHS) as IconName[];
const EXTRA_ICONS = Object.keys(EXTRA_ICON_PATHS) as IconName[];
const DANGER_LEVELS: readonly (AvalancheDangerLevel | null)[] = [
  null,
  0,
  1,
  2,
  3,
  4,
  5,
];

const TYPE_SAMPLES = [
  {
    role: "Stort tall (snødybde)",
    className: "text-[40px] leading-none font-extrabold",
    sample: "142 cm",
  },
  {
    role: "Tall i punktkort",
    className: "text-[28px] leading-tight font-extrabold",
    sample: "−4,5 °C · 8 m/s",
  },
  {
    role: "Faregrad-navn",
    className: "text-[26px] leading-tight font-extrabold",
    sample: "Betydelig",
  },
  {
    role: "Tittel",
    className: "text-[22px] leading-tight font-extrabold",
    sample: "Playground Sogn",
  },
  {
    role: "Seksjonstittel",
    className: "text-[16px] leading-snug font-bold",
    sample: "Vis i kartet",
  },
  {
    role: "Brødtekst",
    className: "text-[15px] leading-relaxed font-normal",
    sample:
      "Bruk Tab for å kontrollere synlig fokusramme på både lys og mørk flate.",
  },
  {
    role: "Hjelpetekst",
    className: "text-[13px] leading-snug font-normal text-muted",
    sample: "Indre Sogn · oppdatert kl. 07:00",
  },
  {
    role: "Minste tillatte (skala/kreditering)",
    className: "text-[12px] leading-snug font-normal text-muted",
    sample: "© Kartverket · NVE · MET Norway",
  },
] as const;

type CameraFilter = "all" | "mountain" | "road";

export function UiShowcase() {
  const [pressed40, setPressed40] = useState(true);
  const [pressed48, setPressed48] = useState(false);
  const [pressedOnInk, setPressedOnInk] = useState(true);
  const [cameraFilter, setCameraFilter] = useState<CameraFilter>("all");
  const [segmentLarge, setSegmentLarge] = useState<"depth" | "fresh">("depth");
  const [steepnessOn, setSteepnessOn] = useState(true);
  const [runoutOn, setRunoutOn] = useState(false);
  const [regobsOn, setRegobsOn] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  return (
    <main className="min-h-dvh bg-ground px-5 py-8 text-ink">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="space-y-2">
          <p className="text-[13px] font-semibold text-muted">
            Internt kontrollbilde · kun tilgjengelig utenfor produksjon
          </p>
          <h1 className="text-[28px] font-extrabold tracking-tight text-ink">
            Designtokens og UI-primitiver
          </h1>
          <p className="max-w-2xl text-[15px] leading-relaxed text-muted">
            Referanse for Spec 12. Alle kontroller støtter tastaturfokus (Tab),
            hover kun når pekeren støtter hover, trykket/valgt tilstand og
            deaktivert tilstand.
          </p>
        </header>

        <Card
          as="section"
          ariaLabel="Fargetokens"
          padding="lg"
          className="space-y-4"
        >
          <h2 className="text-[16px] font-bold">Fargetokens (@theme)</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOKEN_DISPLAY_ORDER.map((item) => {
              const hex = COLOR_TOKENS[item.key];
              const compareHex = COLOR_TOKENS[item.compareBg];
              const ratio = formatContrastRatio(
                getContrastRatio(hex, compareHex),
              );
              return (
                <div
                  key={item.key}
                  className="flex items-start gap-3 rounded-control border border-line bg-surface p-3"
                >
                  <span
                    className="h-11 w-11 shrink-0 rounded-control-sm border border-line"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[14px] font-bold text-ink">
                      {TOKEN_CSS_VARS[item.key]}
                    </p>
                    <p className="text-[13px] text-muted">
                      {hex} · {ratio} mot {item.compareBg}
                    </p>
                    <p className="text-[12px] text-muted">{item.utility}</p>
                    <p className="text-[12px] text-muted">{item.usage}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          as="section"
          ariaLabel="Typografi"
          padding="lg"
          className="space-y-4"
        >
          <h2 className="text-[16px] font-bold">
            Schibsted Grotesk & tabular-nums
          </h2>
          <div className="divide-y divide-line">
            {TYPE_SAMPLES.map((item) => (
              <div
                key={item.role}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <span className="text-[13px] font-medium text-muted">
                  {item.role}
                </span>
                <span className={item.className}>{item.sample}</span>
              </div>
            ))}
          </div>
          <p className="text-[13px] text-muted">
            Talloppsett: 0123456789 · 111 cm vs 888 cm (lik sifferbredde via{" "}
            <code className="rounded-control-sm bg-fill px-1.5 py-0.5 text-[12px] text-ink">
              tabular-nums
            </code>
            )
          </p>
        </Card>

        <Card
          as="section"
          ariaLabel="Ikonsett"
          padding="lg"
          className="space-y-4"
        >
          <h2 className="text-[16px] font-bold">
            Ikoner (Spec 12 + støtteikoner)
          </h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {SPEC_ICONS.map((name) => (
              <div
                key={name}
                className="flex flex-col items-center gap-2 rounded-control border border-line bg-surface p-3 text-ink"
              >
                <Icon name={name} size={24} />
                <span className="text-[13px] text-muted">{name}</span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {EXTRA_ICONS.map((name) => (
              <div
                key={name}
                className="flex flex-col items-center gap-2 rounded-control bg-fill p-3 text-ink"
              >
                <Icon name={name} size={20} />
                <span className="text-[12px] text-muted">{name}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card
          as="section"
          ariaLabel="IconButton"
          padding="lg"
          className="space-y-5"
        >
          <h2 className="text-[16px] font-bold">
            IconButton (40 / 48 px, lys og mørk flate)
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <IconButton
                label="Kartvalg (40 px, normal)"
                icon="layers"
                size={40}
              />
              <IconButton
                label="Kartvalg (40 px, trykket)"
                icon="layers"
                size={40}
                pressed={pressed40}
                onClick={() => setPressed40((prev) => !prev)}
              />
              <IconButton
                label="Kartvalg (40 px, deaktivert)"
                icon="layers"
                size={40}
                disabled
              />
            </div>

            <div className="flex items-center gap-2">
              <IconButton
                label="Min posisjon (48 px, normal)"
                icon="location"
                size={48}
              />
              <IconButton
                label="3D-terreng (48 px, trykket)"
                icon="cube"
                size={48}
                pressed={pressed48}
                onClick={() => setPressed48((prev) => !prev)}
              />
              <IconButton
                label="Min posisjon (48 px, deaktivert)"
                icon="location"
                size={48}
                disabled
              />
            </div>

            <div className="flex items-center gap-2">
              <IconButton label="Lukk (ghost)" icon="close" variant="ghost" />
              <IconButton label="Zoom inn (ink)" icon="plus" variant="ink" />
              <IconButton
                label="Zoom ut (ink, deaktivert)"
                icon="minus"
                variant="ink"
                disabled
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-control bg-ink p-4">
            <span className="text-[13px] font-medium text-on-ink-muted">
              Mørk menyflate (hvit tastaturfokus):
            </span>
            <IconButton
              label="Skred på mørk meny"
              icon="avalanche"
              variant="on-ink"
              pressed={pressedOnInk}
              onClick={() => setPressedOnInk((prev) => !prev)}
            />
            <IconButton
              label="Snø på mørk meny"
              icon="snow"
              variant="on-ink"
              pressed={false}
              onClick={() => setPressedOnInk((prev) => !prev)}
            />
            <IconButton
              label="Vær på mørk meny (deaktivert)"
              icon="weather"
              variant="on-ink"
              disabled
            />
          </div>
        </Card>

        <Card
          as="section"
          ariaLabel="SegmentedControl"
          padding="lg"
          className="space-y-4"
        >
          <h2 className="text-[16px] font-bold">SegmentedControl</h2>
          <div className="flex flex-col items-start gap-4">
            <SegmentedControl
              label="Kameratype"
              value={cameraFilter}
              onChange={setCameraFilter}
              options={[
                { value: "all", label: "Alle" },
                { value: "mountain", label: "Fjell" },
                { value: "road", label: "Veg" },
              ]}
            />
            <SegmentedControl
              label="Snøkartmodus"
              size="lg"
              fullWidth
              value={segmentLarge}
              onChange={setSegmentLarge}
              options={[
                { value: "depth", label: "Snødybde" },
                { value: "fresh", label: "Nysnø per døgn" },
              ]}
            />
            <SegmentedControl
              label="Deaktiverte valg"
              value="a"
              onChange={() => {}}
              options={[
                { value: "a", label: "Valgt" },
                { value: "b", label: "Utilgjengelig", disabled: true },
                { value: "c", label: "Normal" },
              ]}
            />
            <SegmentedControl
              label="Hele gruppen deaktivert"
              value="1"
              disabled
              onChange={() => {}}
              options={[
                { value: "1", label: "10 dager" },
                { value: "2", label: "30 dager" },
              ]}
            />
          </div>
        </Card>

        <Card
          as="section"
          ariaLabel="LayerSwitch"
          padding="lg"
          className="space-y-2"
        >
          <h2 className="text-[16px] font-bold">
            LayerSwitch (ekte checkbox, outline #6F838B i av-stilling)
          </h2>
          <div className="divide-y divide-line">
            <LayerSwitch
              label="Bratthet"
              accessibleName="Bratthetskart"
              description="Tilgjengelig navn er «Bratthetskart», synlig tekst er kortere."
              checked={steepnessOn}
              onChange={setSteepnessOn}
              swatch={
                <span className="block h-3.5 w-3.5 rounded-full bg-ink" />
              }
            />
            <LayerSwitch
              label="Utløpssoner (KAST)"
              description="Av-stilling bruker --color-outline (#6F838B, 4,0 : 1 mot hvit)."
              checked={runoutOn}
              onChange={setRunoutOn}
            />
            <LayerSwitch
              label="Regobs-observasjoner"
              checked={regobsOn}
              onChange={setRegobsOn}
            />
            <LayerSwitch
              label="Deaktivert bryter (av)"
              checked={false}
              disabled
              onChange={() => {}}
            />
            <LayerSwitch
              label="Deaktivert bryter (på)"
              checked
              disabled
              onChange={() => {}}
            />
          </div>
        </Card>

        <Card
          as="section"
          ariaLabel="DangerBadge"
          padding="lg"
          className="space-y-4"
        >
          <h2 className="text-[16px] font-bold">
            DangerBadge (26 / 30 / 48 / 64 px)
          </h2>
          <div className="space-y-4">
            {DANGER_BADGE_SIZES.map((size) => (
              <div key={size} className="flex flex-wrap items-center gap-3">
                <span className="w-16 text-[13px] font-medium text-muted">
                  {size} px
                </span>
                {DANGER_LEVELS.map((level) => {
                  const key = level === null ? "empty" : String(level);
                  return (
                    <div key={key} className="flex items-center gap-2">
                      <DangerBadge level={level} size={size} />
                      {size === 48 ? (
                        <span className="text-[13px] text-muted">
                          {level === null
                            ? "Tom"
                            : DANGER_LEVEL_META[level].label}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </Card>

        <Card
          as="section"
          ariaLabel="StatusNote"
          padding="lg"
          className="space-y-3"
        >
          <h2 className="text-[16px] font-bold">
            StatusNote (alle fem tilstander)
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            <StatusNote tone="loading" title="Henter snødybde">
              Spør NVE seNorge om beregnede verdier for valgt punkt.
            </StatusNote>
            <StatusNote
              tone="error"
              title="Kunne ikke hente varsel"
              onAction={() => setRetryCount((prev) => prev + 1)}
            >
              Sjekk nettforbindelsen og prøv igjen. (Trykket {retryCount}{" "}
              ganger.)
            </StatusNote>
            <StatusNote tone="stale" title="Utdatert varsel">
              Viser sist hentede varsel fra i går kl. 16:40.
            </StatusNote>
            <StatusNote tone="empty" title="Ingen observasjoner">
              Ingen Regobs-observasjoner i valgt tidsrom.
            </StatusNote>
            <StatusNote tone="unconfigured" title="Innlogging ikke konfigurert">
              Firebase er ikke satt opp i dette miljøet.
            </StatusNote>
          </div>
        </Card>

        <section aria-label="Card-varianter" className="space-y-3">
          <h2 className="text-[16px] font-bold">Card-varianter</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Card variant="panel" padding="md">
              <p className="text-[15px] font-bold">panel</p>
              <p className="mt-1 text-[13px] text-muted">
                Hvit flate med dekorativ linje og 16 px radius.
              </p>
            </Card>
            <Card variant="floating" padding="md">
              <p className="text-[15px] font-bold">floating</p>
              <p className="mt-1 text-[13px] text-muted">
                Flytende kartkort med `--shadow-map-card`.
              </p>
            </Card>
            <Card variant="subtle" padding="md">
              <p className="text-[15px] font-bold">subtle</p>
              <p className="mt-1 text-[13px] text-muted">
                Nøytral `fill`-flate for sekundært innhold.
              </p>
            </Card>
          </div>
        </section>
      </div>
    </main>
  );
}
