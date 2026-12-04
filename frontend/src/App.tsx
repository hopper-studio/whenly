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

  const category = params.get('category');
  const dateFrom = params.get('date_from');
  const dateTo = params.get('date_to');
  const upcoming = params.get('upcoming');

  if (category) next.category = category;
  if (dateFrom) next.date_from = dateFrom;
  if (dateTo) next.date_to = dateTo;
  if (upcoming === 'true' || upcoming === '1') next.upcoming = true;

  return next;
}

function writeFiltersToUrl(next: EventFilters) {
  const params = new URLSearchParams();
  if (next.category) params.set('category', next.category);
  if (next.date_from) params.set('date_from', next.date_from);
  if (next.date_to) params.set('date_to', next.date_to);
  if (next.upcoming) params.set('upcoming', 'true');
  if (next.sort && next.sort !== 'asc') params.set('sort', next.sort);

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

  const [events, setEvents] = useState<Event[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [canRetry, setCanRetry] = useState(true);

  const [filters, setFilters] = useState<EventFilters>(initialFilters);
  const [dateFrom, setDateFrom] = useState(initialFilters.date_from ?? '');
  const [dateTo, setDateTo] = useState(initialFilters.date_to ?? '');
  const [category, setCategory] = useState(initialFilters.category ?? '');
  const [upcomingOnly, setUpcomingOnly] = useState(Boolean(initialFilters.upcoming));

  const [editing, setEditing] = useState<Event | null>(null);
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
      setEvents(await getEvents(nextFilters));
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

  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => setError('Не удалось загрузить категории.'));

    void refresh(initialFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function commitFilters(next: EventFilters) {
    setFilters(next);
    writeFiltersToUrl(next);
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
    setCategory(nextCategory);
    const next: EventFilters = { ...filters };
    if (nextCategory) next.category = nextCategory;
    else delete next.category;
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
    setCategory('');
    setUpcomingOnly(false);
    commitFilters({ sort: 'asc' });
  }

  async function saveEvent(data: EventInput) {
    if (editing) await updateEvent(editing.id, data);
    else await createEvent(data);
    setEditing(null);
    setShowForm(false);
    await refresh();
  }

  async function confirmDelete() {
    if (!deleting) return;
    await deleteEvent(deleting.id);
    setEvents((current) => current.filter((event) => event.id !== deleting.id));
    setDeleting(null);
  }

  async function showDetails(id: number) {
    setViewing(null);
    setDetailsError('');
    setDetailsLoading(true);
    try {
      setViewing(await getEventById(id));
    } catch {
      setDetailsError('Не удалось загрузить мероприятие. Попробуйте позже.');
    } finally {
      setDetailsLoading(false);
    }
  }

  function closeDetails() {
    setViewing(null);
    setDetailsError('');
    setDetailsLoading(false);
  }

  return (
    <div className={`admin-app${darkMode ? ' theme-dark' : ''}`}>
      <header className="topbar">
        <button
          className="menu-button"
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

          <label className="category-filter">
            <span>Тип события</span>
            <select
              className={category ? `category-select category-${category}` : 'category-select'}
              value={category}
              onChange={(event) => handleCategoryChange(event.target.value)}
            >
              <option value="">Все категории</option>
              {categories.map((item) => (
                <option
                  className={`category-option category-${item.id}`}
                  key={item.id}
                  value={item.id}
                >
                  {item.name}
                </option>
              ))}
            </select>
          </label>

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
              <span className="events-count">Найдено: {events.length}</span>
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
