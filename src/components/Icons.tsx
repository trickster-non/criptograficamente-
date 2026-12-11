import type { CSSProperties } from 'react';

interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export function PixelMark({ size = 26, className, style }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" className={className} style={style} aria-hidden="true">
      <path d="M10 2H18V6H22V10H26V18H22V22H18V26H10V22H6V18H2V10H6V6H10V2Z" stroke="currentColor" strokeWidth="2" />
      <path d="M12 8H18V12H14V16H10V12H12V8ZM10 18H14V22H10V18Z" fill="currentColor" />
    </svg>
  );
}

export function MapIcon({ size = 40, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M4 10L17 6L31 11L44 7V37L31 41L17 36L4 40V10Z" fill="#0b302f" stroke="currentColor" strokeWidth="2" />
      <path d="M17 7V36M31 12V40" stroke="currentColor" strokeWidth="2" opacity=".45" />
      <path d="M9 30H13V24H23V18H32V23H37" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
      <path d="M33 24L41 32M41 24L33 32" stroke="#d5b778" strokeWidth="3" />
    </svg>
  );
}

export function ChestIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <path d="M9 9H15V15H9V9ZM11 15V19H13V15M11 9V5H13V9" />
      <path d="M2 8H8V12H2V8ZM16 12H22V16H16V12Z" />
      <path d="M2 10H8M16 14H22M5 8V12M19 12V16" />
    </svg>
  );
}

export function ArrowIcon({ size = 18, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <path d="M3 10H16M11 5L16 10L11 15" />
    </svg>
  );
}