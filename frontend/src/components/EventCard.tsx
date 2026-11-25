
import type { Event, Category } from '../api/types';

interface EventCardProps {
  event: Event;
  categories: Category[];
  onDetails: (id: number) => void;
  onEdit: (event: Event) => void;
  onDelete: (event: Event) => void;
}

export default function EventCard({
  event,
  categories,
  onDetails,
  onEdit,
  onDelete,
}: EventCardProps) {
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
    <article className="event-card">
      <div className="event-card-top">
        <span className="category-badge">
          {category?.name ?? event.category}
        </span>

        <span className="event-date">
          {formattedDate}
        </span>
      </div>

      <h3>{event.title}</h3>

      <p className="event-location">
        {event.location}
      </p>

      <p className="event-description">
        {event.description || 'Описание отсутствует'}
      </p>

      <div className="event-actions">
        <button
          className="btn btn-primary"
          onClick={() => onDetails(event.id)}
        >
          Подробнее
        </button>

        <button
          className="btn btn-secondary"
          onClick={() => onEdit(event)}
        >
          Изменить
        </button>

        <button
          className="btn btn-danger-outline"
          onClick={() => onDelete(event)}
        >
          Удалить
        </button>
      </div>
    </article>
  );
}
