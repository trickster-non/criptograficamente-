import React, { useRef } from 'react';
import type { Direction } from './RPGCanvas';

interface Props {
  onMove: (dir: Direction) => void;
  onAction: () => void;
  disabled?: boolean;
}

const BtnStyle: React.CSSProperties = {
  background: 'rgba(10, 27, 33, 0.91)',
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'rgba(127, 177, 155, 0.36)',
  borderRadius: '3px',
  color: '#a7cdb7',
  fontFamily: '"Fira Code", monospace',
  fontWeight: 'bold',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  userSelect: 'none',
  WebkitUserSelect: 'none',
  touchAction: 'none',
  cursor: 'pointer',
  transition: 'background 0.08s, transform 0.08s, border-color 0.12s',
  boxShadow: '0 3px 0 rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(196, 227, 201, 0.04)',
};

const BtnActiveStyle: React.CSSProperties = {
  background: 'rgba(96, 163, 129, 0.3)',
  borderColor: '#a7cdb7',
  transform: 'scale(0.92)',
};

function HoldBtn({ label, ariaLabel, onPress, repeatMs = 150, style }: {
  label: React.ReactNode;
  ariaLabel: string;
  onPress: () => void;
  repeatMs?: number;
  style?: React.CSSProperties;
}) {
  const [active, setActive] = React.useState(false);
  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const onPressRef = useRef(onPress);
  React.useEffect(() => { onPressRef.current = onPress; }, [onPress]);

  const clearTimers = () => {
    if (intervalRef.current !== null) { clearInterval(intervalRef.current); intervalRef.current = null; }
    if (timeoutRef.current !== null) { clearTimeout(timeoutRef.current); timeoutRef.current = null; }
  };

  const press = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    clearTimers();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setActive(true);
    onPressRef.current();
    timeoutRef.current = window.setTimeout(() => {
      intervalRef.current = window.setInterval(() => onPressRef.current(), repeatMs);
    }, 220);
  };

  const release = () => { setActive(false); clearTimers(); };
  React.useEffect(() => clearTimers, []);

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className="dpad-button"
      style={{ ...BtnStyle, ...style, ...(active ? BtnActiveStyle : {}) }}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onPointerLeave={release}
      onClick={e => { if (e.detail === 0) onPressRef.current(); }}
      onContextMenu={e => e.preventDefault()}
    >
      {label}
    </button>
  );
}

export default function DPad({ onMove, onAction, disabled }: Props) {
  if (disabled) return null;
  const S = 54;
  const gap = 4;

  return (
    <div className="onscreen-controls">
      <div className="direction-control">
        <div className="direction-buttons" style={{ position: 'relative', width: S * 3 + gap * 2, height: S * 3 + gap * 2 }}>
          <HoldBtn label="▲" ariaLabel="Mover para cima" onPress={() => onMove('up')}
            style={{ position: 'absolute', top: 0, left: S + gap, width: S, height: S, fontSize: 17 }} />
          <HoldBtn label="◀" ariaLabel="Mover para a esquerda" onPress={() => onMove('left')}
            style={{ position: 'absolute', top: S + gap, left: 0, width: S, height: S, fontSize: 17 }} />
          <div className="dpad-center" style={{ top: S + gap, left: S + gap, width: S, height: S }}>
            <span>+</span>
          </div>
          <HoldBtn label="▶" ariaLabel="Mover para a direita" onPress={() => onMove('right')}
            style={{ position: 'absolute', top: S + gap, left: (S + gap) * 2, width: S, height: S, fontSize: 17 }} />
          <HoldBtn label="▼" ariaLabel="Mover para baixo" onPress={() => onMove('down')}
            style={{ position: 'absolute', top: (S + gap) * 2, left: S + gap, width: S, height: S, fontSize: 17 }} />
        </div>
        <span className="control-caption">W A S D <span>/</span> SETAS</span>
      </div>

      <div className="action-control">
        <span className="action-label">AÇÃO</span>
        <HoldBtn
          label={<svg width="25" height="29" viewBox="0 0 24 28" fill="none" aria-hidden="true"><path d="M14 2L4 16H11L9 26L21 11H13L14 2Z" fill="currentColor" /></svg>}
          ariaLabel="Ação: interagir"
          onPress={onAction}
          repeatMs={99999}
          style={{ width: S + 18, height: S + 18, borderRadius: '50%', borderColor: 'rgba(169, 208, 173, 0.65)', background: 'rgba(24, 49, 45, 0.94)' }}
        />
        <span className="control-caption">E <span>/</span> ESPAÇO</span>
      </div>
    </div>
  );
}