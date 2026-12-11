import React, { useEffect, useRef, useState } from 'react';
import TypedBlock from './TypedBlock';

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

// Textos digitados como no diálogo dos baús: linhas simples, "# " para
// subtítulo, `código` destacado, **negrito** e _ênfase_.
const QUESTION_TEXT = [
  'Você já deixou de jogar algum jogo ou usar algum app por conta de anúncios excessivos?',
].join('\n');

const DNS_EXPLAIN = [
  '**Você sabe o que é um DNS?**',
  'Simplificando, é como uma lista telefônica da internet. Quando você digita "youtube.com", o DNS traduz isso para o endereço real do servidor onde o site está hospedado.',
  'Agora imagine usar uma lista telefônica que simplesmente _não tem o número_ dos servidores de propaganda. Resultado: o seu dispositivo tenta ligar pra eles… e não consegue.',
  'É assim que um DNS bloqueador limpa sua navegação.',
].join('\n');

const DEVICE_ASK = [
  '• Você quer aprender como usar?',
  '• Qual é o seu dispositivo?',
  'ex: iOS, Android, Windows…',
].join('\n');

const INSTRUCTIONS: Record<Exclude<Device, null>, string> = {
  android: [
    '# DNS no Android',
    '1. Abra as **Configurações** do celular.',
    '2. Vá em **Rede e Internet** (ou "Conexões", dependendo do modelo).',
    '3. Toque em **DNS Privado**.',
    '4. Escolha **Hostname do provedor de DNS** e digite:',
    '`dns.adguard-dns.com`',
    'Pronto. Todo o tráfego do celular vai passar pelo filtro sem precisar de app extra.',
  ].join('\n'),
  ios: [
    '# DNS no iPhone / iPad (iOS)',
    '1. Vá em **Ajustes → Wi-Fi**.',
    '2. Toque no **"i"** da rede que você está conectado.',
    '3. Role até **Configurar DNS** e selecione **Manual**.',
    '4. Apague tudo que estiver lá e adicione dois endereços:',
    '`94.140.14.14`',
    '`94.140.15.15`',
    'Esses são os servidores oficiais do AdGuard DNS.',
  ].join('\n'),
  windows: [
    '# DNS no PC (Windows)',
    '1. Abra o **Painel de Controle → Rede e Internet → Central de Rede e Compartilhamento**.',
    '2. Clique na sua conexão ativa e depois em **Propriedades**.',
    '3. Selecione **Protocolo IP Versão 4 (TCP/IPv4)** e clique em **Propriedades** de novo.',
    '4. Marque **Usar os seguintes endereços de servidor DNS** e insira:',
    'DNS preferido: `94.140.14.14`',
    'DNS alternativo: `94.140.15.15`',
    'Aplique, clique em OK e feche tudo. Pronto.',
  ].join('\n'),
};

export default function TerminalDialog({ onClose }: Props) {
  const [phase, setPhase] = useState<Phase>('question');
  const [inputValue, setInputValue] = useState('');
  const [device, setDevice] = useState<Device>(null);
  const [deviceInputError, setDeviceInputError] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipTypingRef = useRef<() => void>(() => {});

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

  // Durante a digitação, o primeiro clique/tecla completa o texto na hora.
  // "X" e ESC continuam fechando direto — são ações explícitas.
  const isTyping = () => !!dialogRef.current?.querySelector('[data-typing="running"]');

  const handleClickCapture = (e: React.MouseEvent) => {
    if (!isTyping()) return;
    if ((e.target as HTMLElement).closest('.dialog-close')) return;
    e.preventDefault();
    e.stopPropagation();
    skipTypingRef.current();
  };

  const handleKeyDownCapture = (e: React.KeyboardEvent) => {
    // Repetição de tecla (segurar a tecla que abriu o terminal) não pula a digitação.
    if (!isTyping() || e.key === 'Escape' || e.repeat) return;
    e.preventDefault();
    e.stopPropagation();
    skipTypingRef.current();
  };

  return (
    <div className="dialog-positioner">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="chest-dialog terminal-dialog animate-terminal-open"
        role="dialog"
        aria-modal="true"
        aria-labelledby="terminal-title"
        onClickCapture={handleClickCapture}
        onKeyDownCapture={handleKeyDownCapture}
        onKeyDown={e => { if (e.key === 'Escape') onClose(); else trapFocus(e); }}
      >
        {/* Header */}
        <div className="dialog-header">
          <span className="dialog-prompt" aria-hidden="true">&gt;</span>
          <span id="terminal-title" className="dialog-heading">TERMINAL · DNS BLOQUEADOR</span>
          <button type="button" onClick={onClose} className="dialog-close" aria-label="Fechar terminal">X</button>
        </div>

        <div className="terminal-scroll custom-scrollbar">
          {/* Fase 1: pergunta inicial */}
          <div className="terminal-bubble">
            <span className="terminal-label">SISTEMA</span>
            <TypedBlock text={QUESTION_TEXT} blockIndex={0} skipRef={skipTypingRef} />
          </div>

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
                  <p className="terminal-player-text">...</p>
                </div>
              )}
            </>
          )}

          {/* Fase 2: explicação de DNS */}
          {(phase === 'dns-explain' || phase === 'device-ask' || phase === 'device-input' || phase === 'instructions') && (
            <div className="terminal-bubble">
              <span className="terminal-label">SISTEMA</span>
              <TypedBlock text={DNS_EXPLAIN} blockIndex={1} skipRef={skipTypingRef} />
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
            <div className="terminal-bubble">
              <span className="terminal-label">SISTEMA</span>
              <TypedBlock text={DEVICE_ASK} blockIndex={2} skipRef={skipTypingRef} />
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
                <p className="terminal-player-text">
                  {{ android: 'Android', ios: 'iPhone / iOS', windows: 'Windows / PC' }[device]}
                </p>
              </div>
              <div className="terminal-bubble">
                <span className="terminal-label">SISTEMA</span>
                <TypedBlock key={device} text={INSTRUCTIONS[device]} blockIndex={3} skipRef={skipTypingRef} />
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
