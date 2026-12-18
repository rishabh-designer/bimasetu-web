/** Peetal's button spinner: a pale ring with two opposite arcs in the button's colour turning on it.
    Reads --b-ring and --b-base from the button around it. */
export default function ButtonSpinner({ size }: { size: number }) {
  const stroke = size <= 12 ? 1.5 : 2;
  const r = (size - stroke) / 2;
  const arc = 2 * Math.PI * r;
  const centre = size / 2;
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
      className="animate-spin motion-reduce:[animation-duration:2.4s]"
    >
      <circle
        cx={centre}
        cy={centre}
        r={r}
        stroke="var(--b-ring)"
        strokeWidth={stroke}
      />
      <circle
        cx={centre}
        cy={centre}
        r={r}
        stroke="var(--b-base)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${arc * 0.2} ${arc * 0.3}`}
      />
    </svg>
  );
}
