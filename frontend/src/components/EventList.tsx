
import type { Event, Category } from '../api/types';
import EventCard from './EventCard';

interface EventListProps {
  events: Event[];
  categories: Category[];
  isPast?: boolean;
  onDetails: (id: number) => void;
  onEdit: (event: Event) => void;
  onDelete: (event: Event) => void;
}

export default function EventList({
  events,
  categories,
  isPast = false,
  onDetails,
  onEdit,
  onDelete,
}: EventListProps) {
  if (events.length === 0) {
    return (
      <div className="empty-state">
        <h3>Пока мероприятий нет</h3>
        <p>Добавьте первое мероприятие в афишу.</p>
      </div>
    );
  }

  return (
    <div className="events-grid">
      {events.map((event) => (
        <EventCard
          key={event.id}
          event={event}
          categories={categories}
          isPast={isPast}
          onDetails={onDetails}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
