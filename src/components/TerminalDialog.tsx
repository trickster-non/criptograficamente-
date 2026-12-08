import React, { useEffect, useRef, useState } from 'react';

interface Props { onClose: () => void }

type Phase =
  | 'question'      // "Você já deixou de jogar…"
  | 'player-input'  // campo de texto esperando resposta do jogador
  | 'dns-explain'   // explicação do DNS
  | 'device-ask'    // "Quer aprender? Qual seu dispositivo?"
  | 'device-input'  // campo aguardando o dispositivo
  | 'instructions'; // instruções para o dispositivo detectado

type Device = 'android' | 'ios' | 'windows' | null;

function detectDevice(text: string): Device {
  const t = text.toLowerCase();
  if (/android|samsung|xiaomi|motorola|redmi|google pixel|oneplus/.test(t)) return 'android';
  if (/ios|iphone|ipad|apple/.test(t)) return 'ios';
  if (/windows|pc|notebook|laptop|computador|desktop|win/.test(t)) return 'windows';
  return null;
}

const INSTRUCTIONS: Record<Exclude<Device, null>, React.ReactNode> = {
  android: (
    <div className="terminal-block">
      <p className="terminal-heading">DNS no Android</p>
      <ol className="terminal-list">
        <li>Abra as <strong>Configurações</strong> do celular.</li>
        <li>Vá em <strong>Rede e Internet</strong> (ou "Conexões", dependendo do modelo).</li>
        <li>Toque em <strong>DNS Privado</strong>.</li>
        <li>Escolha <strong>Hostname do provedor de DNS</strong> e digite:</li>
      </ol>
      <code className="terminal-code">dns.adguard-dns.com</code>
      <p className="terminal-note">Pronto. Todo o tráfego do celular vai passar pelo filtro sem precisar de app extra.</p>
    </div>
  ),
  ios: (
    <div className="terminal-block">
      <p className="terminal-heading">DNS no iPhone / iPad (iOS)</p>
      <ol className="terminal-list">
        <li>Vá em <strong>Ajustes → Wi-Fi</strong>.</li>
        <li>Toque no <strong>"i"</strong> da rede que você está conectado.</li>
        <li>Role até <strong>Configurar DNS</strong> e selecione <strong>Manual</strong>.</li>
        <li>Apague tudo que estiver lá e adicione dois endereços:</li>
      </ol>
      <code className="terminal-code">94.140.14.14</code>
      <code className="terminal-code">94.140.15.15</code>
      <p className="terminal-note">Esses são os servidores oficiais do AdGuard DNS.</p>
    </div>
  ),
  windows: (
    <div className="terminal-block">
      <p className="terminal-heading">DNS no PC (Windows)</p>
      <ol className="terminal-list">
        <li>Abra o <strong>Painel de Controle → Rede e Internet → Central de Rede e Compartilhamento</strong>.</li>
        <li>Clique na sua conexão ativa e depois em <strong>Propriedades</strong>.</li>
        <li>Selecione <strong>Protocolo IP Versão 4 (TCP/IPv4)</strong> e clique em <strong>Propriedades</strong> de novo.</li>
        <li>Marque <strong>Usar os seguintes endereços de servidor DNS</strong> e insira:</li>
      </ol>
      <div className="terminal-dns-pair">
        <span>DNS preferido:</span>  <code>94.140.14.14</code>
        <span>DNS alternativo:</span><code>94.140.15.15</code>
      </div>
      <p className="terminal-note">Aplique, clique em OK e feche tudo. Pronto.</p>
    </div>
  ),
};

export default function TerminalDialog({ onClose }: Props) {
  const [phase, setPhase] = useState<Phase>('question');
  const [inputValue, setInputValue] = useState('');
  const [device, setDevice] = useState<Device>(null);
  const [deviceInputError, setDeviceInputError] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus({ preventScroll: true });
    return () => prev?.focus?.({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (phase === 'player-input' || phase === 'device-input') {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [phase]);

  const handlePlayerAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    setInputValue('');
    setPhase('dns-explain');
  };

  const handleDeviceAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    const detected = detectDevice(inputValue.trim());
    if (!detected) {
      setDeviceInputError(true);
      return;
    }
    setDeviceInputError(false);
    setDevice(detected);
    setInputValue('');
    setPhase('instructions');
  };

  const trapFocus = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const els = dialogRef.current?.querySelectorAll<HTMLElement>('button, input, [tabindex="0"]');
    if (!els?.length) return;
    const first = els[0];
    const last = els[els.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialogRef.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  };

  return (
    <div className="dialog-positioner terminal-positioner">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="thought-bubble terminal-dialog animate-slide-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="terminal-title"
        onKeyDown={e => { if (e.key === 'Escape') onClose(); else trapFocus(e); }}
      >
        {/* Header */}
        <div className="dialog-header">
          <span className="terminal-icon" aria-hidden="true">💻</span>
          <span id="terminal-title" className="dialog-heading">TERMINAL · DNS BLOQUEADOR</span>
          <button type="button" onClick={onClose} className="dialog-close" aria-label="Fechar terminal">X</button>
        </div>

        <div className="terminal-scroll custom-scrollbar">
          {/* Fase 1: pergunta inicial */}
          {(phase === 'question' || phase === 'player-input' || phase === 'dns-explain' || phase === 'device-ask' || phase === 'device-input' || phase === 'instructions') && (
            <div className="terminal-bubble user-bubble">
              <span className="terminal-label">SISTEMA</span>
              <p className="terminal-text">Você já deixou de jogar algum jogo ou usar algum app por conta de anúncios excessivos?</p>
            </div>
          )}

          {/* Campo de resposta à pergunta inicial */}
          {phase === 'question' && (
            <form onSubmit={() => setPhase('player-input')} className="terminal-form-inline">
              <button type="submit" className="dialog-button primary">Responder</button>
            </form>
          )}

          {(phase === 'player-input' || phase === 'dns-explain' || phase === 'device-ask' || phase === 'device-input' || phase === 'instructions') && (
            <>
              {/* Resposta do jogador */}
              {phase === 'player-input' ? (
                <form onSubmit={handlePlayerAnswer} className="terminal-player-form">
                  <span className="terminal-label player">VOCÊ</span>
                  <div className="terminal-input-row">
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={e => setInputValue(e.target.value)}
                      placeholder="Dê sua resposta..."
                      className="terminal-input"
                      aria-label="Sua resposta"
                      autoComplete="off"
                    />
                    <button type="submit" className="dialog-button" disabled={!inputValue.trim()}>
                      ENVIAR
                    </button>
                  </div>
                </form>
              ) : (
                <div className="terminal-bubble player-bubble">
                  <span className="terminal-label player">VOCÊ</span>
                  <p className="terminal-text terminal-player-text">...</p>
                </div>
              )}
            </>
          )}

          {/* Fase 2: explicação de DNS */}
          {(phase === 'dns-explain' || phase === 'device-ask' || phase === 'device-input' || phase === 'instructions') && (
            <div className="terminal-bubble user-bubble">
              <span className="terminal-label">SISTEMA</span>
              <p className="terminal-text"><strong>Você sabe o que é um DNS?</strong></p>
              <p className="terminal-text">Simplificando, é como uma lista telefônica da internet. Quando você digita "youtube.com", o DNS traduz isso para o endereço real do servidor onde o site está hospedado.</p>
              <p className="terminal-text">Agora imagine usar uma lista telefônica que simplesmente <em>não tem o número</em> dos servidores de propaganda. Resultado: o seu dispositivo tenta ligar pra eles… e não consegue.</p>
              <p className="terminal-text">É assim que um DNS bloqueador limpa sua navegação.</p>
            </div>
          )}

          {phase === 'dns-explain' && (
            <div className="terminal-form-inline">
              <button type="button" className="dialog-button primary" onClick={() => setPhase('device-ask')}>
                Quero aprender →
              </button>
            </div>
          )}

          {/* Fase 3: perguntar dispositivo */}
          {(phase === 'device-ask' || phase === 'device-input' || phase === 'instructions') && (
            <div className="terminal-bubble user-bubble">
              <span className="terminal-label">SISTEMA</span>
              <ul className="terminal-options">
                <li>• Você quer aprender como usar?</li>
                <li>• Qual é o seu dispositivo?</li>
              </ul>
              <p className="terminal-hint">ex: iOS, Android, Windows…</p>
            </div>
          )}

          {phase === 'device-ask' && (
            <div className="terminal-form-inline">
              <button type="button" className="dialog-button primary" onClick={() => setPhase('device-input')}>
                Quero aprender →
              </button>
            </div>
          )}

          {phase === 'device-input' && (
            <form onSubmit={handleDeviceAnswer} className="terminal-player-form">
              <span className="terminal-label player">VOCÊ</span>
              <div className="terminal-input-row">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={e => { setInputValue(e.target.value); setDeviceInputError(false); }}
                  placeholder="Dê sua resposta..."
                  className={deviceInputError ? 'terminal-input terminal-input-error' : 'terminal-input'}
                  aria-label="Qual é o seu dispositivo"
                  autoComplete="off"
                />
                <button type="submit" className="dialog-button" disabled={!inputValue.trim()}>
                  ENVIAR
                </button>
              </div>
              {deviceInputError && (
                <p className="terminal-error">Não reconheci o dispositivo. Tente: Android, iPhone / iOS ou Windows / PC.</p>
              )}
            </form>
          )}

          {/* Fase 4: instruções para o dispositivo */}
          {phase === 'instructions' && device && (
            <>
              <div className="terminal-bubble player-bubble">
                <span className="terminal-label player">VOCÊ</span>
                <p className="terminal-text terminal-player-text">
                  {{ android: 'Android', ios: 'iPhone / iOS', windows: 'Windows / PC' }[device]}
                </p>
              </div>
              <div className="terminal-bubble user-bubble">
                <span className="terminal-label">SISTEMA</span>
                {INSTRUCTIONS[device]}
              </div>
              <div className="terminal-form-inline">
                <button type="button" className="dialog-button" onClick={() => { setDevice(null); setPhase('device-input'); }}>
                  ← Outro dispositivo
                </button>
                <button type="button" className="dialog-button primary" onClick={onClose}>
                  Entendido ✓
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
