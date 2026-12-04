
import { useState } from 'react';
import type { Event, Category } from '../api/types';

interface EventCardProps {
  event: Event;
  categories: Category[];
  isPast?: boolean;
  onEdit: (event: Event) => void;
  onDelete: (event: Event) => void;
}

export default function EventCard({
  event,
  categories,
  isPast = false,
  onEdit,
  onDelete,
}: EventCardProps) {
  const [descriptionOpen, setDescriptionOpen] = useState(false);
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
    <article className={`event-card category-${event.category}${isPast ? ' is-past' : ''}`}>
      <div className="event-card-top">
        <span className="category-badge">
          <span className="category-dot" />
          {category?.name ?? event.category}
        </span>
      </div>

      <h3>{event.title}</h3>

      <p className="event-location">
        {event.location}
      </p>

      <div className="event-actions">
        <p className="event-date">{formattedDate}</p>
        <button
          className="card-action description-toggle"
          onClick={() => setDescriptionOpen((open) => !open)}
          aria-expanded={descriptionOpen}
        >
          {descriptionOpen ? 'Свернуть описание' : 'Развернуть описание'}
          <span className={descriptionOpen ? 'chevron open' : 'chevron'} />
        </button>

        {descriptionOpen && <p className="event-description">{event.description || 'Описание отсутствует'}</p>}
        <div className="card-action-row">
          <button className="card-action" onClick={() => onEdit(event)}>
            Редактировать событие
          </button>
          <button className="card-action delete-action" onClick={() => onDelete(event)}>
            Удалить
          </button>
        </div>
      </div>
    </article>
  );
}
