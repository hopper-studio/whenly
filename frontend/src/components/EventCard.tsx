
import type { Event, Category } from '../api/types';

interface EventCardProps {
  event: Event;
  categories: Category[];
  isPast?: boolean;
  onDetails: (id: number) => void;
  onEdit: (event: Event) => void;
  onDelete: (event: Event) => void;
}

export default function EventCard({
  event,
  categories,
  isPast = false,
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
        <button className="card-action details-action" onClick={() => onDetails(event.id)}>
          Подробнее
        </button>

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
