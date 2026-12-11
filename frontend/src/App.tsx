import { useEffect, useState } from 'react';
import {
  createEvent,
  deleteEvent,
  getCategories,
  getEventById,
  getEvents,
  updateEvent,
} from './api/eventsApi';
import type { Category, Event, EventFilters, EventInput, ValidationError } from './api/types';
import DeleteModal from './components/DeleteModal';
import EventDetails from './components/EventDetails';
import EventForm from './components/EventForm';
import EventList from './components/EventList';

function readFiltersFromUrl(): EventFilters {
  const params = new URLSearchParams(window.location.search);
  const next: EventFilters = {
    sort: params.get('sort') === 'desc' ? 'desc' : 'asc',
  };

  const category = [...new Set(params.getAll('category').flatMap((value) => value.split(',')).filter(Boolean))];
  const search = params.get('search');
  const dateFrom = params.get('date_from');
  const dateTo = params.get('date_to');
  const upcoming = params.get('upcoming');

  if (category.length) next.category = category;
  if (search) next.search = search;
  if (dateFrom) next.date_from = dateFrom;
  if (dateTo) next.date_to = dateTo;
  if (upcoming === 'true' || upcoming === '1') next.upcoming = true;

  return next;
}

function readEventIdFromUrl(): number | null {
  const raw = new URLSearchParams(window.location.search).get('event');
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function writeStateToUrl(nextFilters: EventFilters, eventId: number | null) {
  const params = new URLSearchParams();
  nextFilters.category?.forEach((value) => params.append('category', value));
  if (nextFilters.search) params.set('search', nextFilters.search);
  if (nextFilters.date_from) params.set('date_from', nextFilters.date_from);
  if (nextFilters.date_to) params.set('date_to', nextFilters.date_to);
  if (nextFilters.upcoming) params.set('upcoming', 'true');
  if (nextFilters.sort && nextFilters.sort !== 'asc') params.set('sort', nextFilters.sort);
  if (eventId !== null) params.set('event', String(eventId));

  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', nextUrl);
}

function isCompleteDate(value: string): boolean {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  return year >= 1000;
}

export default function App() {
  const [initialFilters] = useState<EventFilters>(() => readFiltersFromUrl());
  const [initialEventId] = useState<number | null>(() => readEventIdFromUrl());

  const [events, setEvents] = useState<Event[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [canRetry, setCanRetry] = useState(true);

  const [filters, setFilters] = useState<EventFilters>(initialFilters);
  const [dateFrom, setDateFrom] = useState(initialFilters.date_from ?? '');
  const [dateTo, setDateTo] = useState(initialFilters.date_to ?? '');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(initialFilters.category ?? []);
  const [search, setSearch] = useState(initialFilters.search ?? '');
  const [upcomingOnly, setUpcomingOnly] = useState(Boolean(initialFilters.upcoming));

  const [editing, setEditing] = useState<Event | null>(null);
  const [activeEventId, setActiveEventId] = useState<number | null>(initialEventId);
  const [viewing, setViewing] = useState<Event | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [deleting, setDeleting] = useState<Event | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(false);

  async function refresh(nextFilters = filters) {
    setLoading(true);
    setError('');
    setCanRetry(true);
    try {
      const results = await getEvents(nextFilters);
      setEvents(results);
      if (Object.keys(nextFilters).every((key) => key === 'sort')) setTotalCount(results.length);
    } catch (err) {
      const apiError = err as ValidationError;
      if (apiError?.code === 'VALIDATION_ERROR') {
        const fieldMessage = apiError.fields?.date_to || apiError.fields?.date_from;
        setEvents([]);
        setCanRetry(false);
        setError(fieldMessage || apiError.message);
      } else {
        setCanRetry(true);
        setError('Не удалось загрузить события. Попробуйте ещё раз.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function showDetails(id: number) {
    setActiveEventId(id);
    writeStateToUrl(filters, id);
    setViewing(null);
    setDetailsError('');
    setDetailsLoading(true);
    try {
      setViewing(await getEventById(id));
    } catch (err) {
      const apiError = err as ValidationError;
      if (apiError?.code === 'NOT_FOUND') {
        setDetailsError('Мероприятие не найдено или было удалено.');
      } else {
        setDetailsError('Не удалось загрузить мероприятие. Попробуйте позже.');
      }
    } finally {
      setDetailsLoading(false);
    }
  }

  function closeDetails() {
    setActiveEventId(null);
    writeStateToUrl(filters, null);
    setViewing(null);
    setDetailsError('');
    setDetailsLoading(false);
  }

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => setError('Не удалось загрузить категории.'));

    void getEvents({ sort: 'asc' }).then((allEvents) => setTotalCount(allEvents.length)).catch(() => undefined);

    void refresh(initialFilters);

    if (initialEventId !== null) {
      void showDetails(initialEventId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function commitFilters(next: EventFilters) {
    setFilters(next);
    writeStateToUrl(next, activeEventId);
    void refresh(next);
  }

  function handleDateFromChange(nextValue: string) {
    setDateFrom(nextValue);
    if (!isCompleteDate(nextValue)) return;

    const next: EventFilters = { ...filters };
    if (nextValue) next.date_from = nextValue;
    else delete next.date_from;
    commitFilters(next);
  }

  function handleDateToChange(nextValue: string) {
    setDateTo(nextValue);
    if (!isCompleteDate(nextValue)) return;

    const next: EventFilters = { ...filters };
    if (nextValue) next.date_to = nextValue;
    else delete next.date_to;
    commitFilters(next);
  }

  function handleCategoryChange(nextCategory: string) {
    const updated = selectedCategories.includes(nextCategory)
      ? selectedCategories.filter((item) => item !== nextCategory)
      : [...selectedCategories, nextCategory];
    setSelectedCategories(updated);
    const next: EventFilters = { ...filters };
    if (updated.length) next.category = updated;
    else delete next.category;
    commitFilters(next);
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    const next: EventFilters = { ...filters };
    if (value.trim()) next.search = value.trim();
    else delete next.search;
    commitFilters(next);
  }

  function handleSortChange(nextSort: 'asc' | 'desc') {
    commitFilters({ ...filters, sort: nextSort });
  }

  function handleUpcomingToggle(checked: boolean) {
    setUpcomingOnly(checked);
    const next: EventFilters = { ...filters };
    if (checked) next.upcoming = true;
    else delete next.upcoming;
    commitFilters(next);
  }

  function resetFilters() {
    setDateFrom('');
    setDateTo('');
    setSelectedCategories([]);
    setSearch('');
    setUpcomingOnly(false);
    commitFilters({ sort: 'asc' });
  }

  async function saveEvent(data: EventInput) {
    if (editing) await updateEvent(editing.id, data);
    else await createEvent(data);
    setEditing(null);
    setShowForm(false);
    await refresh();
    void getEvents({ sort: 'asc' }).then((allEvents) => setTotalCount(allEvents.length)).catch(() => undefined);
  }

  async function confirmDelete() {
    if (!deleting) return;
    const deletedId = deleting.id;
    await deleteEvent(deletedId);
    setEvents((current) => current.filter((event) => event.id !== deletedId));
    setTotalCount((count) => Math.max(0, count - 1));
    if (activeEventId === deletedId) {
      closeDetails();
    }
    setDeleting(null);
  }

  return (
    <div className={`admin-app${darkMode ? ' theme-dark' : ''}`}>
      <header className="topbar">
        <button
          className="menu-button"
          type="button"
          aria-label={sidebarOpen ? 'Свернуть меню' : 'Развернуть меню'}
          aria-expanded={sidebarOpen}
          aria-controls="admin-sidebar"
          onClick={() => setSidebarOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
        <a className="brand" href="#home">АФИША</a>
        <div className="topbar-spacer" />
        <button
          className="theme-toggle"
          type="button"
          onClick={() => setDarkMode((enabled) => !enabled)}
          aria-label={darkMode ? 'Включить светлую тему' : 'Включить тёмную тему'}
          title={darkMode ? 'Светлая тема' : 'Тёмная тема'}
        >
          {darkMode ? '☀' : '☾'}
        </button>
      </header>

      <aside id="admin-sidebar" className={`sidebar${sidebarOpen ? ' is-open' : ' is-collapsed'}`}>
        <button className="nav-item active" type="button">Главная</button>
        <div className="sidebar-actions">
          <button
            className="sidebar-add"
            type="button"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            ＋ Добавить событие
          </button>
        </div>
        <a className="about-link" href="#about">О проекте</a>
      </aside>

      <main className="admin-main" id="home">
        <div className="page-heading">
          <div>
            <p className="eyebrow">УПРАВЛЕНИЕ СОБЫТИЯМИ</p>
            <h1>Афиша событий</h1>
          </div>
          <button
            className="add-event-button"
            type="button"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
          >
            ＋ Новое событие
          </button>
        </div>

        <div className="filter-bar" role="search">
          <label className="search-filter">
            <span>Поиск по названию</span>
            <input
              type="search"
              placeholder="Введите название события"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
            />
          </label>
          <label>
            <span>Дата с</span>
            <input
              aria-label="Дата с"
              type="date"
              max={dateTo || undefined}
              value={dateFrom}
              onChange={(event) => handleDateFromChange(event.target.value)}
            />
          </label>

          <label>
            <span>Дата по</span>
            <input
              aria-label="Дата по"
              type="date"
              min={dateFrom || undefined}
              value={dateTo}
              onChange={(event) => handleDateToChange(event.target.value)}
            />
          </label>

          <fieldset className="category-filter">
            <legend>Тип события</legend>
            <div className="category-options">
              {categories.map((item) => (
                <label key={item.id}>
                  <input type="checkbox" checked={selectedCategories.includes(item.id)} onChange={() => handleCategoryChange(item.id)} />
                  <span>{item.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="sort-filter">
            <span>Сортировка</span>
            <select
              value={filters.sort ?? 'asc'}
              onChange={(event) => handleSortChange(event.target.value as 'asc' | 'desc')}
            >
              <option value="asc">Сначала ближайшие</option>
              <option value="desc">Сначала дальние</option>
            </select>
          </label>

          <label className="upcoming-filter">
            <input
              type="checkbox"
              checked={upcomingOnly}
              onChange={(event) => handleUpcomingToggle(event.target.checked)}
            />
            <span>Только предстоящие</span>
          </label>

          <button type="button" className="filter-reset" onClick={resetFilters}>
            Сбросить
          </button>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            {canRetry && (
              <button type="button" onClick={() => void refresh()}>
                Повторить
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="loading-state">Загружаем события…</div>
        ) : (
          <section className="events-section">
            <div className="section-heading">
              <div>
                <h2>{upcomingOnly ? 'Предстоящие мероприятия' : 'Все мероприятия'}</h2>
                <p>
                  {upcomingOnly
                    ? 'События с датой проведения не раньше сегодняшнего дня'
                    : 'Полная городская афиша с учётом выбранных фильтров'}
                </p>
              </div>
              <span className="events-count">Показано: {events.length} из {totalCount}</span>
            </div>

            <EventList
              events={events}
              categories={categories}
              onDetails={(id) => {
                void showDetails(id);
              }}
              onEdit={(event) => {
                setEditing(event);
                setShowForm(true);
              }}
              onDelete={setDeleting}
            />
          </section>
        )}
      </main>

      {showForm && (
        <EventForm
          categories={categories}
          initialEvent={editing}
          onSubmit={saveEvent}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {(viewing || detailsLoading || detailsError) && (
        <EventDetails
          event={viewing}
          categories={categories}
          onClose={closeDetails}
          loading={detailsLoading}
          error={detailsError}
        />
      )}

      {deleting && (
        <DeleteModal
          event={deleting}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
