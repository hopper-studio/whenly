import { useEffect, useState } from 'react';
import type { Category, Event } from '../api/types';

interface EventDetailsProps {
  event: Event | null;
  categories: Category[];
  onClose: () => void;
  loading?: boolean;
  error?: string;
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
  return Promise.resolve();
}

export default function EventDetails({
  event,
  categories,
  onClose,
  loading = false,
  error = '',
}: EventDetailsProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [event?.id]);

  const category = categories.find((item) => item.id === event?.category);

  const formattedDate = event
    ? new Date(`${event.event_date}T00:00:00`).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  async function handleShare() {
    if (!event) return;
    const shareUrl = new URL(window.location.pathname, window.location.origin);
    shareUrl.searchParams.set('id', String(event.id));
    await copyText(shareUrl.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <section
        className="modal details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="details-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Закрыть">
          ×
        </button>

        {event && (
          <span className="category-badge">
            {category?.name ?? event.category}
          </span>
        )}

        <h2 id="details-title">
          {loading ? 'Загрузка мероприятия…' : (event?.title ?? 'Мероприятие недоступно')}
        </h2>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {event && (
          <>
            <div className="details-info">
              <div>
                <span>Дата проведения</span>
                <strong>{formattedDate}</strong>
              </div>

              <div>
                <span>Место проведения</span>
                <strong>{event.location}</strong>
              </div>

              <div>
                <span>Категория</span>
                <strong>{category?.name ?? event.category}</strong>
              </div>
            </div>

            <div className="details-description">
              <h3>Описание мероприятия</h3>
              <p>{event.description || 'Описание отсутствует'}</p>
            </div>
          </>
        )}

        <div className="details-actions">
          {event && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void handleShare()}
            >
              {copied ? 'Ссылка скопирована ✓' : 'Скопировать ссылку'}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Закрыть
          </button>
        </div>
      </section>
    </div>
  );
}
