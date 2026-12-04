import type { Event, Category } from '../api/types';
import EventCard from './EventCard';

interface EventListProps {
  events: Event[];
  categories: Category[];
  onDetails: (id: number) => void;
  onEdit: (event: Event) => void;
  onDelete: (event: Event) => void;
}

function getLocalToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function EventList({
  events,
  categories,
  onDetails,
  onEdit,
  onDelete,
}: EventListProps) {
  if (events.length === 0) {
    return (
      <div className="empty-state">
        <h3>Мероприятий не найдено</h3>
        <p>Попробуйте изменить параметры фильтра или добавьте новое событие.</p>
      </div>
    );
  }

  const today = getLocalToday();

  return (
    <div className="events-grid">
      {events.map((event) => (
        <EventCard
          key={event.id}
          event={event}
          categories={categories}
          isPast={event.event_date < today}
          onDetails={onDetails}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
