import { useState, useEffect } from "react";
import { ContributionDay } from "@/lib/github";

const MONTH_NAMES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const getLevelColor = (level: number): string => {
  // Escala verde tipo GitHub para que los niveles altos se distingan bien
  switch (level) {
    case 0:
      return "bg-gray-100 dark:bg-gray-800"; // Sin contribuciones
    case 1:
      return "bg-green-200 dark:bg-green-900"; // Bajo
    case 2:
      return "bg-green-400 dark:bg-green-700"; // Medio
    case 3:
      return "bg-green-600 dark:bg-green-500"; // Alto
    case 4:
      return "bg-green-800 dark:bg-green-300"; // Muy alto
    default:
      return "bg-gray-100 dark:bg-gray-800";
  }
};

interface ChartPoint {
  x: number;
  y: number;
  value: number;
}

// Genera una curva suave (Catmull-Rom convertida a bézier) para el estilo de gráfica financiera
const buildSmoothPath = (points: ChartPoint[], chartHeight: number, tension = 0.22): string => {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  const clampY = (value: number) => Math.min(chartHeight - 2, Math.max(2, value));
  let path = `M ${points[0].x} ${points[0].y}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = clampY(p1.y + (p2.y - p0.y) * tension);
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = clampY(p2.y - (p3.y - p1.y) * tension);

    path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }

  return path;
};

interface ContributionGraphProps {
  className?: string;
}

export function ContributionGraph({ className = "" }: ContributionGraphProps) {
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [data, setData] = useState<ContributionDay[]>([]);
  const [totalContributions, setTotalContributions] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // El año en curso se calcula en cada render: el 1 de enero el siguiente año
  // deja de ser "coming soon" automáticamente, sin tocar código.
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 2025 + 2 }, (_, index) => 2025 + index);

  useEffect(() => {
    const fetchContributions = async () => {
      try {
        setIsLoading(true);

        // Llamada al endpoint interno que consulta GitHub en el servidor
        const { fetchGitHubContributions } = await import('@/lib/github');

        const fromDate = `${selectedYear}-01-01`;
        const toDate = `${selectedYear}-12-31`;

        const { contributions, totalContributions } = await fetchGitHubContributions(fromDate, toDate);

        setData(contributions);
        setTotalContributions(totalContributions);
        setError(null);
      } catch (err) {
        console.error('Error fetching GitHub contributions:', err);
        setError('Could not load contribution data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchContributions();
  }, [selectedYear]);

  const weekCount = Math.max(1, Math.ceil(data.length / 7));
  const gridColumns = `repeat(${weekCount}, minmax(0, 1fr))`;
  const gridRows = "repeat(7, minmax(0, 1fr))";

  // Etiquetas de meses del mapa de calor, colocadas en su semana correspondiente
  const heatmapMonthLabels: { name: string; position: number }[] = [];
  let lastHeatmapMonth = -1;

  for (let i = 0; i < data.length; i += 7) {
    const firstDayOfYear = data
      .slice(i, i + 7)
      .find((day) => Number(day.date.slice(0, 4)) === selectedYear);

    if (!firstDayOfYear) continue;

    const month = Number(firstDayOfYear.date.slice(5, 7)) - 1;
    if (month !== lastHeatmapMonth) {
      heatmapMonthLabels.push({ name: MONTH_NAMES[month], position: i / 7 });
      lastHeatmapMonth = month;
    }
  }

  // Gráfica de actividad: detalle semanal a lo largo de los 12 meses
  const chartWidth = 1200;
  const chartHeight = 220;
  const chartPaddingY = 24;
  const chartPaddingX = 12;

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const isCurrentYear = selectedYear === now.getFullYear();
  const yearStart = Date.UTC(selectedYear, 0, 1);
  const yearEnd = Date.UTC(selectedYear + 1, 0, 1);
  const yearLength = yearEnd - yearStart;

  const dateFraction = (dateStr: string) => {
    const [year, month, day] = dateStr.split("-").map(Number);
    const time = Date.UTC(year, month - 1, day);
    return Math.min(1, Math.max(0, (time - yearStart) / yearLength));
  };

  const weeklyValues: number[] = [];
  const weeklyX: number[] = [];
  const weeklyStartDates: string[] = [];

  for (let i = 0; i < data.length; i += 7) {
    const chunk = data
      .slice(i, i + 7)
      .filter((day) => Number(day.date.slice(0, 4)) === selectedYear);

    if (chunk.length === 0) continue;

    const startDate = chunk[0].date;
    if (isCurrentYear && startDate > todayStr) continue;

    weeklyValues.push(chunk.reduce((sum, day) => sum + day.count, 0));
    weeklyX.push(chartPaddingX + dateFraction(startDate) * (chartWidth - chartPaddingX * 2));
    weeklyStartDates.push(startDate);
  }

  const maxWeekly = Math.max(...weeklyValues, 1);
  const chartPoints: ChartPoint[] = weeklyValues.map((value, index) => ({
    x: weeklyX[index],
    y: chartPaddingY + (1 - value / maxWeekly) * (chartHeight - chartPaddingY * 2),
    value,
  }));

  const linePath = buildSmoothPath(chartPoints, chartHeight);
  const areaPath = chartPoints.length
    ? `${linePath} L ${chartPoints[chartPoints.length - 1].x} ${chartHeight} L ${chartPoints[0].x} ${chartHeight} Z`
    : "";

  // Marcadores de los 12 meses posicionados por fecha real
  const monthMarkers = MONTH_NAMES.map((name, index) => ({
    name,
    left: ((Date.UTC(selectedYear, index, 1) - yearStart) / yearLength) * 100,
    isFuture: isCurrentYear && index > now.getMonth(),
  }));

  if (isLoading) {
    return (
      <div className={`py-6 px-0 sm:p-6 ${className}`}>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-4"></div>
          <div
            className="grid grid-flow-col gap-[1px] sm:gap-1 p-1 sm:p-4 border rounded-lg dark:border-gray-700 bg-white dark:bg-gray-900/50"
            style={{ gridTemplateColumns: 'repeat(53, minmax(0, 1fr))', gridTemplateRows: gridRows }}
          >
            {Array.from({ length: 371 }).map((_, i) => (
              <div key={i} className="w-full aspect-square bg-gray-200 dark:bg-gray-700 rounded-sm" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !data || data.length === 0) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="text-center py-8">
          <p className="text-gray-500 dark:text-gray-400">
            {error || "Could not load contribution data"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`py-6 px-0 sm:p-6 ${className}`}>
      <div className="mb-4 px-6 sm:px-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-foreground dark:text-white mb-2 flex items-center gap-2">
            GitHub Activity
            <svg
              className="w-5 h-5 fill-gray-700 dark:fill-gray-300"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M12 0C5.374 0 0 5.373 0 12 0 17.302 3.438 21.8 8.207 23.387c.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
            </svg>
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            <span className="text-lg font-bold text-blue-500">
              {totalContributions.toLocaleString()}
            </span>
            {` contributions in ${selectedYear}`}
          </p>
        </div>

        <div className="flex items-stretch bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5 sm:p-1 self-start sm:self-center">
          {years.map((year) => {
            const isComingSoon = year > currentYear;

            return (
              <button
                key={year}
                onClick={() => setSelectedYear(year)}
                disabled={isComingSoon}
                title={isComingSoon ? "Coming soon" : undefined}
                className={`flex flex-col items-center justify-center px-2 py-1 text-xs sm:px-4 sm:py-1.5 sm:text-sm font-medium rounded-md transition-all ${
                  isComingSoon
                    ? "text-gray-400 dark:text-gray-500 opacity-60 cursor-not-allowed"
                    : selectedYear === year
                      ? "bg-white dark:bg-gray-700 text-blue-600 dark:text-blue-400 shadow-sm"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                }`}
              >
                <span className={isComingSoon ? "blur-[1.5px]" : undefined}>{year}</span>
                {isComingSoon && (
                  <span className="text-[7px] sm:text-[8px] uppercase tracking-wide text-gray-400 dark:text-gray-500">
                    Coming soon
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative overflow-hidden -mx-6 sm:mx-0">
        {/* Etiquetas de meses */}
        <div className="grid gap-[1px] sm:gap-1 mb-1 px-1 sm:px-4" style={{ gridTemplateColumns: gridColumns }}>
          {heatmapMonthLabels.map((month, index) => (
            <div
              key={`${month.name}-${index}`}
              className="text-[9px] sm:text-[10px] leading-none text-gray-500 dark:text-gray-400 text-left whitespace-nowrap"
              style={{ gridColumnStart: month.position + 1 }}
            >
              {month.name}
            </div>
          ))}
        </div>

        <div className="border border-x-0 sm:border-x rounded-none sm:rounded-lg dark:border-gray-700 bg-white dark:bg-gray-900/50 overflow-hidden">
          <div
            className="grid grid-flow-col gap-[1px] sm:gap-1 p-1 sm:p-4"
            style={{ gridTemplateColumns: gridColumns, gridTemplateRows: gridRows }}
          >
            {data.map((day, index) => (
              <div
                key={`${day.date}-${index}`}
                className={`w-full aspect-square rounded-[2px] sm:rounded-sm transition-all duration-200 hover:scale-110 ${getLevelColor(day.level)}`}
                title={`${day.count} contribution${day.count !== 1 ? "s" : ""} on ${new Date(day.date).toLocaleDateString()}`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mt-4 px-6 sm:px-0 text-xs text-gray-500 dark:text-gray-400">
        <span>Less</span>
        <div className="flex items-center gap-1">
          {[0, 1, 2, 3, 4].map(level => (
            <div
              key={level}
              className={`w-3 h-3 rounded-sm ${getLevelColor(level)}`}
            />
          ))}
        </div>
        <span>More</span>
      </div>

      {/* Gráfica de actividad */}
      <div className="mt-5 sm:mt-6">
        <div className="-mx-6 sm:mx-0 relative overflow-hidden rounded-none sm:rounded-2xl px-0 pt-3 pb-2 sm:p-4">
          {/* Fondo y borde desvanecidos en los laterales */}
          <div className="pointer-events-none absolute inset-0 rounded-none sm:rounded-2xl border border-x-0 sm:border-x border-[#006FEE]/15 bg-gradient-to-b from-[#006FEE]/[0.07] via-transparent to-transparent [mask-image:linear-gradient(to_right,transparent_0%,black_7%,black_93%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_7%,black_93%,transparent_100%)]">
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-[radial-gradient(ellipse_at_bottom,rgba(0,111,238,0.18),transparent_70%)]" />
          </div>

          <div className="relative h-28 sm:h-36 w-full [mask-image:linear-gradient(to_right,transparent_0%,black_6%,black_94%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_right,transparent_0%,black_6%,black_94%,transparent_100%)]">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
              role="img"
              aria-label={`Actividad semanal de ${selectedYear}`}
            >
              <defs>
                <linearGradient id="monthlyAreaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#006FEE" stopOpacity="0.45" />
                  <stop offset="60%" stopColor="#006FEE" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#006FEE" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="monthlyLineGradient" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#006FEE" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </linearGradient>
              </defs>

              <path d={areaPath} fill="url(#monthlyAreaGradient)" />
              <path
                d={linePath}
                fill="none"
                stroke="url(#monthlyLineGradient)"
                strokeWidth={2.5}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ filter: "drop-shadow(0 0 6px rgba(0, 111, 238, 0.55))" }}
              />
            </svg>

            {chartPoints.map((point, index) => {
              const isLast = index === chartPoints.length - 1;
              const weekLabel = weeklyStartDates[index]?.split("-").reverse().join("/");

              return (
                <span
                  key={`dot-${index}`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#006FEE] ring-2 ring-white/90 dark:ring-[#0b0f19] ${
                    isLast
                      ? "h-2.5 w-2.5 shadow-[0_0_14px_rgba(0,111,238,0.95)] animate-pulse"
                      : "hidden sm:block h-1 w-1 opacity-70 shadow-[0_0_6px_rgba(0,111,238,0.7)]"
                  }`}
                  style={{
                    left: `${(point.x / chartWidth) * 100}%`,
                    top: `${(point.y / chartHeight) * 100}%`,
                  }}
                  title={`Semana del ${weekLabel}: ${point.value} contribuciones`}
                />
              );
            })}
          </div>

          <div className="relative mt-2 h-3">
            {monthMarkers.map((month, index) => {
              const isFirst = index === 0;
              const isLast = index === monthMarkers.length - 1;

              return (
                <span
                  key={month.name}
                  className={`absolute top-0 text-[8px] sm:text-[10px] uppercase tracking-wide ${
                    isFirst ? "translate-x-0" : isLast ? "-translate-x-full" : "-translate-x-1/2"
                  } ${
                    month.isFuture
                      ? "text-gray-300 dark:text-gray-700"
                      : "text-gray-500 dark:text-gray-400"
                  }`}
                  style={{
                    left: isFirst ? "2px" : isLast ? `calc(${month.left}% - 2px)` : `${month.left}%`,
                  }}
                >
                  {month.name}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
