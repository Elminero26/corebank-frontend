import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, ShieldCheck, X } from 'lucide-react';
import { decodeJwt, formatTimeRemaining } from '../utils/authStorage.js';
import { formatDateTime } from '../utils/formatters.js';

export function JwtInspectorModal({ session, isOpen, onClose }) {
  const [copiedField, setCopiedField] = useState(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !session) return null;

  const decoded = decodeJwt(session.token);
  const bearerHeader = `Authorization: Bearer ${session.token}`;

  const handleCopy = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="jwt-inspector-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-card--wide">
        <div className="modal-card__header">
          <div className="modal-card__title-wrap">
            <span className="modal-card__icon" aria-hidden="true">
              <KeyRound size={18} />
            </span>
            <div>
              <h3 id="jwt-inspector-title" className="modal-card__title">
                Inspector de Sesión JWT
              </h3>
              <p className="modal-card__endpoint mono">
                Cabecera inyectada automáticamente en cada petición REST
              </p>
            </div>
          </div>

          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-card__body">
          <div className="jwt-meta-strip">
            <div className="jwt-meta-item">
              <span className="jwt-meta-item__label">Usuario (sub)</span>
              <strong className="mono">{session.username}</strong>
            </div>
            <div className="jwt-meta-item">
              <span className="jwt-meta-item__label">Origen del Token</span>
              <span className={`badge ${session.isDemo ? 'badge--warning' : 'badge--credit'}`}>
                {session.isDemo ? 'JWT Demo Local' : 'JWT Servidor Backend'}
              </span>
            </div>
            <div className="jwt-meta-item">
              <span className="jwt-meta-item__label">Validez</span>
              <span className="tabular-nums">
                {formatTimeRemaining(session.expiresAt)}
                {session.expiresAt ? ` (${formatDateTime(session.expiresAt)})` : ''}
              </span>
            </div>
          </div>

          <div className="jwt-section">
            <div className="jwt-section__head">
              <span className="jwt-section__label">
                <ShieldCheck size={14} aria-hidden="true" />
                Cabecera HTTP enviada
              </span>
              <div className="jwt-section__actions">
                <button
                  type="button"
                  className="copy-pill copy-pill--light"
                  onClick={() => handleCopy('token', session.token)}
                >
                  {copiedField === 'token' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedField === 'token' ? 'Token copiado' : 'Copiar token'}
                </button>
                <button
                  type="button"
                  className="copy-pill copy-pill--light"
                  onClick={() => handleCopy('header', bearerHeader)}
                >
                  {copiedField === 'header' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedField === 'header' ? 'Cabecera copiada' : 'Copiar Bearer'}
                </button>
              </div>
            </div>
            <pre className="jwt-pre jwt-pre--wrap">
              <code>{bearerHeader}</code>
            </pre>
          </div>

          {decoded ? (
            <div className="jwt-decoded-grid">
              <div className="jwt-section">
                <span className="jwt-section__label">JWT Header</span>
                <pre className="jwt-pre">
                  <code>{JSON.stringify(decoded.header, null, 2)}</code>
                </pre>
              </div>
              <div className="jwt-section">
                <span className="jwt-section__label">JWT Payload (Claims)</span>
                <pre className="jwt-pre">
                  <code>{JSON.stringify(decoded.payload, null, 2)}</code>
                </pre>
              </div>
            </div>
          ) : (
            <p className="empty-subtitle">
              El token devuelto por el backend es opaco (no tiene estructura Base64URL de 3
              segmentos), pero se está enviando correctamente como Bearer token.
            </p>
          )}
        </div>

        <div className="modal-card__footer">
          <button type="button" className="btn btn--secondary btn--sm" onClick={onClose}>
            Cerrar inspector
          </button>
        </div>
      </div>
    </div>
  );
}
