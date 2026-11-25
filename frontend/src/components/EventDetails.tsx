
import type { Event, Category } from '../api/types';

interface EventDetailsProps {
  event: Event;
  categories: Category[];
  onClose: () => void;
}

export default function EventDetails({
  event,
  categories,
  onClose,
}: EventDetailsProps) {
  const category = categories.find(
    (item) => item.id === event.category
  );

  const formattedDate = new Date(
    `${event.event_date}T00:00:00`
  ).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <section
        className="modal details-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="details-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="modal-close"
          onClick={onClose}
          aria-label="Закрыть"
        >
          ×
        </button>

        <span className="category-badge">
          {category?.name ?? event.category}
        </span>

        <h2 id="details-title">{event.title}</h2>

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
          <p>
            {event.description || 'Описание отсутствует'}
          </p>
        </div>

        <button className="btn btn-primary" onClick={onClose}>
          Закрыть
        </button>
      </section>
    </div>
  );
}
