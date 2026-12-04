import { useEffect, useMemo, useState } from 'react';
import {
  createEvent,
  deleteEvent,
  getCategories,
  getEventById,
  getEvents,
  updateEvent,
} from './api/eventsApi';
import type { Category, Event, EventFilters, EventInput } from './api/types';
import DeleteModal from './components/DeleteModal';
import EventDetails from './components/EventDetails';
import EventForm from './components/EventForm';
import EventList from './components/EventList';

export default function App() {
  const [events, setEvents] = useState<Event[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<EventFilters>({ sort: 'asc' });
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [category, setCategory] = useState('');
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
    try {
      setEvents(await getEvents(nextFilters));
    } catch {
      setError('Не удалось загрузить события. Попробуйте ещё раз.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    getCategories().then(setCategories).catch(() => setError('Не удалось загрузить категории.'));
    getEvents({ sort: 'asc' }).then(setEvents).catch(() => setError('Не удалось загрузить события. Попробуйте ещё раз.')).finally(() => setLoading(false));
  }, []);

  const { upcoming, past } = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      upcoming: events.filter((event) => event.event_date >= today),
      past: events.filter((event) => event.event_date < today),
    };
  }, [events]);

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

  function applyFilters() {
    const next: EventFilters = { sort: filters.sort ?? 'asc' };
    if (dateFrom) next.date_from = dateFrom;
    if (dateTo) next.date_to = dateTo;
    if (category) next.category = category;
    setFilters(next);
    void refresh(next);
  }

  function resetFilters() {
    setDateFrom('');
    setDateTo('');
    setCategory('');
    const next: EventFilters = { sort: 'asc' };
    setFilters(next);
    void refresh(next);
  }

  const listProps = {
    events: upcoming,
    categories,
    isPast: false,
    onDetails: (id: number) => { void showDetails(id); },
    onEdit: (event: Event) => { setEditing(event); setShowForm(true); },
    onDelete: setDeleting,
  };
  const pastProps = { ...listProps, events: past, isPast: true };

  return (
    <div className={`admin-app${darkMode ? ' theme-dark' : ''}`}>
      <header className="topbar">
        <button
          className="menu-button"
          aria-label={sidebarOpen ? 'Свернуть меню' : 'Развернуть меню'}
          aria-expanded={sidebarOpen}
          aria-controls="admin-sidebar"
          onClick={() => setSidebarOpen((open) => !open)}
        ><span /><span /><span /></button>
        <a className="brand" href="#home">АФИША</a>
        <div className="topbar-spacer" />
        <button
          className="theme-toggle"
          type="button"
          onClick={() => setDarkMode((enabled) => !enabled)}
          aria-label={darkMode ? 'Включить светлую тему' : 'Включить тёмную тему'}
          title={darkMode ? 'Светлая тема' : 'Тёмная тема'}
        >{darkMode ? '☀' : '☾'}</button>
      </header>

      <aside id="admin-sidebar" className={`sidebar${sidebarOpen ? ' is-open' : ' is-collapsed'}`}>
        <button className="nav-item active">Главная</button>
        <div className="sidebar-actions">
          <button className="sidebar-add" onClick={() => { setEditing(null); setShowForm(true); }}>＋ Добавить событие</button>
        </div>
        <a className="about-link" href="#about">О проекте</a>
      </aside>

      <main className="admin-main" id="home">
        <div className="page-heading">
          <div><p className="eyebrow">УПРАВЛЕНИЕ СОБЫТИЯМИ</p><h1>Афиша событий</h1></div>
          <button className="add-event-button" onClick={() => { setEditing(null); setShowForm(true); }}>＋ Новое событие</button>
        </div>

        <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); applyFilters(); }}>
          <label><span>Дата с</span><input aria-label="Дата с" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
          <label><span>Дата по</span><input aria-label="Дата по" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
          <label className="category-filter"><span>Тип события</span><select className={category ? `category-select category-${category}` : 'category-select'} value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Все категории</option>{categories.map((item) => <option className={`category-option category-${item.id}`} key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="sort-filter"><span>Сортировка</span><select value={filters.sort ?? 'asc'} onChange={(event) => setFilters({ ...filters, sort: event.target.value as 'asc' | 'desc' })}><option value="asc">Сначала ближайшие</option><option value="desc">Сначала дальние</option></select></label>
          <button type="submit" className="filter-submit">Найти</button>
          <button type="button" className="filter-reset" onClick={resetFilters}>Сбросить</button>
        </form>

        {error && <div className="error-banner" role="alert">{error}<button onClick={() => void refresh()}>Повторить</button></div>}
        {loading ? <div className="loading-state">Загружаем события…</div> : <>
          <section className="events-section">
            <div className="section-heading"><div><h2>Предстоящие</h2><p>События, которые скоро состоятся</p></div><span className="events-count">{upcoming.length} событий</span></div>
            <EventList {...listProps} />
          </section>
          {past.length > 0 && <section className="events-section past-section">
            <div className="section-heading"><div><h2>Прошедшие</h2><p>Архив городских событий</p></div><span className="events-count">{past.length} событий</span></div>
            <EventList {...pastProps} />
          </section>}
        </>}
      </main>

      {showForm && <EventForm categories={categories} initialEvent={editing} onSubmit={saveEvent} onCancel={() => { setShowForm(false); setEditing(null); }} />}
      {(viewing || detailsLoading || detailsError) && <EventDetails event={viewing} categories={categories} onClose={closeDetails} loading={detailsLoading} error={detailsError} />}
      {deleting && <DeleteModal event={deleting} onConfirm={() => void confirmDelete()} onCancel={() => setDeleting(null)} />}
    </div>
  );
}
