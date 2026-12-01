import { useId } from 'react'
import { cn } from '@/lib/cn'

interface Props {
  data: number[] | null
  className?: string
  /** Drawn size in pixels. The chart scales to fit. */
  width?: number
  height?: number
}

/** A small price trend. Green when the period ended higher than it started, red when lower. No data draws a flat dash. */
export function Sparkline({ data, className, width = 96, height = 32 }: Props) {
  const gradient = useId()

  if (!data || data.length < 2) {
    return (
      <svg width={width} height={height} className={className} role="img" aria-label="No price history">
        <line x1="2" x2={width - 2} y1={height / 2} y2={height / 2} stroke="rgba(255,255,255,0.18)" strokeDasharray="2 4" />
      </svg>
    )
  }

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const pad = 2
  const x = (i: number) => pad + (i / (data.length - 1)) * (width - pad * 2)
  const y = (v: number) => pad + (1 - (v - min) / range) * (height - pad * 2)
  const line = data.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  const area = `${line} L${x(data.length - 1).toFixed(1)} ${height} L${x(0).toFixed(1)} ${height} Z`
  const change = ((data[data.length - 1] - data[0]) / data[0]) * 100
  const up = change >= 0
  const color = up ? '#7BD88F' : '#F2545B'

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn('overflow-visible', className)}
      role="img"
      aria-label={`Price over the last 7 days, ${up ? 'up' : 'down'} ${Math.abs(change).toFixed(1)} percent`}
    >
      <defs>
        <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradient})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(data.length - 1)} cy={y(data[data.length - 1])} r="2.2" fill={color} />
    </svg>
  )
}
