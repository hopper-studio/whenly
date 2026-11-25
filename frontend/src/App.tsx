import { useEffect, useState } from 'react';

import type {
  Event,
  Category,
  EventInput,
  ValidationError,
} from './api/types';

import {
  getEvents,
  getCategories,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
} from './api/eventsApi';

import EventList from './components/EventList';
import EventDetails from './components/EventDetails';
import EventForm from './components/EventForm';
import DeleteModal from './components/DeleteModal';

function getErrorMessage(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error
  ) {
    return String((error as ValidationError).message);
  }

  return 'Произошла непредвиденная ошибка';
}

function App() {
  const [events, setEvents] = useState<Event[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<Event | null>(null);

  const [isCreating, setIsCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadEvents() {
    const data = await getEvents({ sort: 'asc' });
    setEvents(data);
  }

  useEffect(() => {
    async function initialize() {
      try {
        setLoading(true);

        const [eventsData, categoriesData] = await Promise.all([
          getEvents({ sort: 'asc' }),
          getCategories(),
        ]);

        setEvents(eventsData);
        setCategories(categoriesData);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    void initialize();
  }, []);

  // Просмотр полного мероприятия
  async function handleDetails(id: number) {
    try {
      const event = await getEventById(id);
      setSelectedEvent(event);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  // Создание мероприятия
  async function handleCreate(data: EventInput) {
    await createEvent(data);
    await loadEvents();
    setIsCreating(false);
    setError('');
  }

  // Редактирование мероприятия
  async function handleUpdate(data: EventInput) {
    if (!editingEvent) return;

    await updateEvent(editingEvent.id, data);
    await loadEvents();
    setEditingEvent(null);
    setError('');
  }

  // Удаление мероприятия
  async function handleDelete() {
    if (!deletingEvent) return;

    try {
      await deleteEvent(deletingEvent.id);
      await loadEvents();

      setDeletingEvent(null);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header-content">
          <a href="/" className="logo">
            <span className="logo-icon">W</span>
            <span>Whenly</span>
          </a>

          <span className="header-label">
            АфишаГорода
          </span>
        </div>
      </header>

      <main className="container main-content">
        <section className="hero">
          <div>
            <span className="hero-label">
              СОБЫТИЯ ТВОЕГО ГОРОДА
            </span>

            <h1>
              Афиша мероприятий
            </h1>

            <p>
              Открывай интересные события и создавай
              собственную городскую афишу.
            </p>
          </div>

          <button
            className="btn btn-primary add-button"
            onClick={() => setIsCreating(true)}
          >
            <span>+</span>
            Добавить мероприятие
          </button>
        </section>

        <section className="events-section">
          <div className="section-heading">
            <div>
              <h2>Все мероприятия</h2>
              <p>
                Найди событие по душе
              </p>
            </div>

            <span className="events-count">
              {events.length} мероприятий
            </span>
          </div>

          {error && (
            <div className="error-banner" role="alert">
              {error}
              <button onClick={() => setError('')}>
                ×
              </button>
            </div>
          )}

          {loading ? (
            <div className="loading-state">
              Загрузка мероприятий...
            </div>
          ) : (
            <EventList
              events={events}
              categories={categories}
              onDetails={handleDetails}
              onEdit={setEditingEvent}
              onDelete={setDeletingEvent}
            />
          )}
        </section>
      </main>

      <footer className="footer">
        <div className="container">
          Whenly — АфишаГорода
        </div>
      </footer>

      {/* Просмотр мероприятия */}
      {selectedEvent && (
        <EventDetails
          event={selectedEvent}
          categories={categories}
          onClose={() => setSelectedEvent(null)}
        />
      )}

      {/* Создание мероприятия */}
      {isCreating && (
        <EventForm
          categories={categories}
          initialEvent={null}
          onSubmit={handleCreate}
          onCancel={() => setIsCreating(false)}
        />
      )}

      {/* Редактирование мероприятия */}
      {editingEvent && (
        <EventForm
          key={editingEvent.id}
          categories={categories}
          initialEvent={editingEvent}
          onSubmit={handleUpdate}
          onCancel={() => setEditingEvent(null)}
        />
      )}

      {/* Подтверждение удаления */}
      {deletingEvent && (
        <DeleteModal
          event={deletingEvent}
          onConfirm={handleDelete}
          onCancel={() => setDeletingEvent(null)}
        />
      )}
    </div>
  );
}

export default App;
