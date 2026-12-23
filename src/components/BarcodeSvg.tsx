import { encodeCode39 } from '../lib/code39';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  className?: string;
}

export function BarcodeSvg({ value, height = 44, className = '' }: BarcodeSvgProps) {
  const { sanitized, bars, totalWidth } = encodeCode39(value);

  return (
    <svg
      viewBox={`0 0 ${totalWidth} ${height}`}
      preserveAspectRatio="none"
      className={className}
      role="img"
      aria-label={`Código de barras ${sanitized}`}
      shapeRendering="crispEdges"
    >
      {bars.map((r, idx) => (
        <rect key={idx} x={r.x} y={0} width={r.w} height={height} fill="#0e1022" />
      ))}
    </svg>
  );
}
