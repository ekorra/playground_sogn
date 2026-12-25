import { describeWeatherSymbol, type WeatherIconId } from "@/lib/weather/symbols";

export interface WeatherIconProps {
  readonly symbolCode: string | null | undefined;
  readonly size?: number;
  readonly decorative?: boolean;
  readonly className?: string;
}

const PRECIP_CLOUD_PATH =
  "M7 13.8h10a3.5 3.5 0 0 0 .4-7 4.9 4.9 0 0 0-9.5-.8 4 4 0 0 0-.9 7.8z";
const LOWER_CLOUD_PATH =
  "M9.5 19h8a3.4 3.4 0 0 0 .3-6.8 4.8 4.8 0 0 0-9.2-.9 3.9 3.9 0 0 0 .9 7.7z";

function renderIconGeometry(iconId: WeatherIconId) {
  switch (iconId) {
    case "sun":
      return (
        <>
          <circle cx={12} cy={12} r={4} />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" />
        </>
      );
    case "moon":
      return <path d="M20 14.5A8 8 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z" />;
    case "sun-cloud":
      return (
        <>
          <path d={LOWER_CLOUD_PATH} />
          <path d="M6.3 11.4a3.6 3.6 0 1 1 5.8-3.1M8.5 1.8v1.3M2.9 4.2l.9.9M1.8 9.2h1.3M14.1 4.2l-.9.9" />
        </>
      );
    case "moon-cloud":
      return (
        <>
          <path d={LOWER_CLOUD_PATH} />
          <path d="M10.8 9a3.5 3.5 0 0 1-3.2-5.5 4.3 4.3 0 1 0-1.4 8.1" />
        </>
      );
    case "cloud":
      return <path d="M7 17h10a3.5 3.5 0 0 0 .4-7 4.9 4.9 0 0 0-9.5-.8A4 4 0 0 0 7 17z" />;
    case "fog":
      return <path d="M4 8h13M7 12h13M4 16h11M18 16h2" />;
    case "rain":
      return (
        <>
          <path d={PRECIP_CLOUD_PATH} />
          <path d="M8.6 16.7l-1.5 3.8M12.8 16.7l-1.5 3.8M17 16.7l-1.5 3.8" />
        </>
      );
    case "heavy-rain":
      return (
        <>
          <path d={PRECIP_CLOUD_PATH} />
          <path d="M7.4 16.4l-1.4 3.2M11.1 17l-1.6 4.1M14.9 16.4l-1.4 3.2M18.5 17l-1.6 4.1" />
        </>
      );
    case "sleet":
      return (
        <>
          <path d={PRECIP_CLOUD_PATH} />
          <path d="M7.6 16.6l-1.4 3.7M15.4 16.6l-1.4 3.7" />
          <path d="M10.9 19.6v.01M18.5 17.6v.01" strokeWidth={2.2} />
        </>
      );
    case "snow":
      return (
        <>
          <path d={PRECIP_CLOUD_PATH} />
          <path
            d="M8 17.2v.01M12 17.2v.01M16 17.2v.01M10 20.6v.01M14 20.6v.01"
            strokeWidth={2.2}
          />
        </>
      );
    case "heavy-snow":
      return (
        <>
          <path d={PRECIP_CLOUD_PATH} />
          <path
            d="M6 17.1v.01M10 17.1v.01M14 17.1v.01M18 17.1v.01M8 20.6v.01M12 20.6v.01M16 20.6v.01"
            strokeWidth={2.2}
          />
        </>
      );
    case "thunder":
      return (
        <>
          <path d="M9.3 13.8H7a4 4 0 0 1 .9-7.8 4.9 4.9 0 0 1 9.5.8 3.5 3.5 0 0 1-.4 7h-1.8" />
          <path d="M13.2 13.2l-3 4h4l-3 4.3" />
        </>
      );
    case "unknown":
    default:
      return (
        <>
          <circle cx={12} cy={12} r={8.5} />
          <path d="M9.6 9.4a2.4 2.4 0 1 1 3.5 2.2l-1.1 2v.6" />
          <path d="M12 17v.01" strokeWidth={2.2} />
        </>
      );
  }
}

export function WeatherIcon({
  symbolCode,
  size = 24,
  decorative = false,
  className,
}: WeatherIconProps) {
  const { iconId, label } = describeWeatherSymbol(symbolCode);
  const a11yProps = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": label };

  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `shrink-0 ${className}` : "shrink-0"}
      {...a11yProps}
    >
      {renderIconGeometry(iconId)}
    </svg>
  );
}
