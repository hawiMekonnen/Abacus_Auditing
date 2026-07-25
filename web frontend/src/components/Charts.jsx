import { useId } from "react";

// Hand-drawn SVG rather than a charting library: two small charts don't
// justify the dependency, and the axes here need to speak in birr and in the
// same day buckets the tax estimate is built from.

const W = 920;
const H = 260;
const PAD = { top: 14, right: 14, bottom: 30, left: 62 };

const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

// Round the top of the axis up to a readable number so the gridline labels
// land on 20k rather than 18,732.
function niceMax(value) {
  if (!value || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const scaled = value / magnitude;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10;
  return step * magnitude;
}

// One decimal, no trailing zero: a gridline at 12,500 has to read 12.5k, not
// 13k, or the axis quietly disagrees with the table underneath it.
function oneDecimal(n) {
  return String(Math.round(n * 10) / 10);
}

function compact(value) {
  const n = Number(value) || 0;
  const size = Math.abs(n);
  if (size >= 1_000_000) return `${oneDecimal(n / 1_000_000)}M`;
  if (size >= 1_000) return `${oneDecimal(n / 1_000)}k`;
  return oneDecimal(n);
}

function full(value) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function dayLabel(iso) {
  const [, month, day] = String(iso).split("-").map(Number);
  return month && day ? `${MONTHS[month - 1]} ${day}` : iso;
}

// With a month of data every label would collide, so only every nth is drawn.
function labelStep(count, maxLabels = 9) {
  return Math.max(1, Math.ceil(count / maxLabels));
}

function Axes({ max, ticks = 4 }) {
  const lines = Array.from({ length: ticks + 1 }, (_, i) => (max / ticks) * i);
  return (
    <g className="chart-axis">
      {lines.map((value, i) => {
        const y = PAD.top + PLOT_H - (value / max) * PLOT_H;
        return (
          <g key={i}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} />
            <text x={PAD.left - 10} y={y + 4} textAnchor="end">
              {compact(value)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Empty({ message }) {
  return <p className="sub chart-empty">{message}</p>;
}

// ── Turnover over time ──────────────────────────────────────────────────────

export function TurnoverChart({ days, average }) {
  const gradientId = useId();

  if (!days || days.length === 0) {
    return <Empty message="No sales logged yet, so there is nothing to plot." />;
  }

  const max = niceMax(Math.max(...days.map((d) => d.total), average || 0));
  const step = labelStep(days.length);

  // A single day has no line to draw, so it sits in the middle of the plot.
  const x = (i) => (days.length === 1 ? PAD.left + PLOT_W / 2 : PAD.left + (PLOT_W * i) / (days.length - 1));
  const y = (value) => PAD.top + PLOT_H - (value / max) * PLOT_H;

  const points = days.map((d, i) => [x(i), y(d.total)]);
  const line = points.map(([px, py], i) => `${i === 0 ? "M" : "L"}${px} ${py}`).join(" ");
  const area = `${line} L${points[points.length - 1][0]} ${PAD.top + PLOT_H} L${points[0][0]} ${PAD.top + PLOT_H} Z`;
  const averageY = average > 0 ? y(average) : null;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Daily turnover">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand-navy)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--brand-navy)" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      <Axes max={max} />

      {days.length > 1 && <path className="chart-area" d={area} fill={`url(#${gradientId})`} />}
      {days.length > 1 && <path className="chart-line" d={line} />}

      {averageY !== null && (
        <g className="chart-average">
          <line x1={PAD.left} x2={W - PAD.right} y1={averageY} y2={averageY} />
          <text x={W - PAD.right} y={averageY - 7} textAnchor="end">
            average {compact(average)}
          </text>
        </g>
      )}

      {points.map(([px, py], i) => (
        <circle key={days[i].date} className="chart-dot" cx={px} cy={py} r={days.length > 40 ? 2 : 3.5}>
          <title>{`${days[i].date} · ETB ${full(days[i].total)}`}</title>
        </circle>
      ))}

      <g className="chart-xlabels">
        {days.map((d, i) =>
          i % step === 0 || i === days.length - 1 ? (
            <text key={d.date} x={x(i)} y={H - 10} textAnchor="middle">
              {dayLabel(d.date)}
            </text>
          ) : null
        )}
      </g>
    </svg>
  );
}

// ── Sold against collected ──────────────────────────────────────────────────

export function CollectionChart({ days }) {
  if (!days || days.length === 0) {
    return <Empty message="Nothing sold or collected yet, so there is nothing to compare." />;
  }

  const max = niceMax(Math.max(...days.flatMap((d) => [d.sold, d.received])));
  const step = labelStep(days.length);

  const slot = PLOT_W / days.length;
  const barW = Math.max(3, Math.min(24, (slot - 10) / 2));
  const y = (value) => PAD.top + PLOT_H - (value / max) * PLOT_H;

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sold against collected">
      <Axes max={max} />

      {days.map((d, i) => {
        const centre = PAD.left + slot * i + slot / 2;
        const base = PAD.top + PLOT_H;
        return (
          <g key={d.date}>
            <rect
              className="chart-bar sold"
              x={centre - barW - 1}
              y={y(d.sold)}
              width={barW}
              height={Math.max(0, base - y(d.sold))}
            >
              <title>{`${d.date} · sold ETB ${full(d.sold)}`}</title>
            </rect>
            <rect
              className="chart-bar received"
              x={centre + 1}
              y={y(d.received)}
              width={barW}
              height={Math.max(0, base - y(d.received))}
            >
              <title>{`${d.date} · collected ETB ${full(d.received)}`}</title>
            </rect>
          </g>
        );
      })}

      <g className="chart-xlabels">
        {days.map((d, i) =>
          i % step === 0 || i === days.length - 1 ? (
            <text key={d.date} x={PAD.left + slot * i + slot / 2} y={H - 10} textAnchor="middle">
              {dayLabel(d.date)}
            </text>
          ) : null
        )}
      </g>
    </svg>
  );
}

export function ChartLegend({ items }) {
  return (
    <ul className="chart-legend">
      {items.map((item) => (
        <li key={item.label}>
          <span className={`chart-swatch ${item.tone}`} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

// The tinted panel the chart sits on, carrying its caption or key.
export function ChartCard({ title, legend, children }) {
  return (
    <figure className="chart-card">
      {(title || legend) && (
        <figcaption className="chart-card-head">
          {title && <span className="chart-title">{title}</span>}
          {legend && <ChartLegend items={legend} />}
        </figcaption>
      )}
      {children}
    </figure>
  );
}
