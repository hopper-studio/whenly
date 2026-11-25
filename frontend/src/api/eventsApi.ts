import type {
  Event,
  Category,
  EventInput,
  EventFilters,
  ValidationError,
} from './types';

const API_URL = '/api';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

const categories: Category[] = [
  { id: 'concert', name: 'Концерт' },
  { id: 'lecture', name: 'Лекция' },
  { id: 'exhibition', name: 'Выставка' },
  { id: 'sport', name: 'Спорт' },
  { id: 'theater', name: 'Театр' },
  { id: 'festival', name: 'Фестиваль' },
  { id: 'workshop', name: 'Мастер-класс' },
  { id: 'meetup', name: 'Митап' },
  { id: 'cinema', name: 'Кино' },
  { id: 'other', name: 'Другое' },
];

let mockEvents: Event[] = [
  {
    id: 1,
    title: 'Концерт',
    event_date: '2026-12-01',
    location: 'Центральный парк',
    description: 'Описание концерта',
    category: 'concert',
    created_at: '2026-11-19T10:00:00Z',
  },
  {
    id: 2,
    title: 'Лекция',
    event_date: '2026-12-05',
    location: 'Западный парк',
    description: 'Описание лекции',
    category: 'lecture',
    created_at: '2026-11-20T12:00:00Z',
  },
  {
    id: 3,
    title: 'Выставка',
    event_date: '2026-12-10',
    location: 'Восточный парк',
    description: 'Описание выставки',
    category: 'exhibition',
    created_at: '2026-11-21T09:00:00Z',
  },
  {
    id: 4,
    title: 'Спортивное мероприятие',
    event_date: '2026-12-15',
    location: 'Северный парк',
    description: 'Описание спорта',
    category: 'sport',
    created_at: '2026-11-22T14:00:00Z',
  },
];

async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    let error: ValidationError;

    try {
      error = await response.json();
    } catch {
      error = {
        code: 'VALIDATION_ERROR',
        message: `Ошибка сервера: ${response.status}`,
      };
    }

    throw error;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function getCategories(): Promise<Category[]> {
  if (USE_MOCKS) return categories;

  return request<Category[]>('/categories');
}

export async function getEvents(
  filters: EventFilters = {},
): Promise<Event[]> {
  if (USE_MOCKS) {
    let result = [...mockEvents];

    if (filters.category) {
      result = result.filter(
        event => event.category === filters.category,
      );
    }

    if (filters.date_from) {
      result = result.filter(
        event => event.event_date >= filters.date_from!,
      );
    }

    if (filters.date_to) {
      result = result.filter(
        event => event.event_date <= filters.date_to!,
      );
    }

    if (filters.upcoming) {
      const today = new Date().toISOString().slice(0, 10);

      result = result.filter(
        event => event.event_date >= today,
      );
    }

    result.sort((a, b) =>
      filters.sort === 'desc'
        ? b.event_date.localeCompare(a.event_date)
        : a.event_date.localeCompare(b.event_date),
    );

    return result;
  }

  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params.append(key, String(value));
    }
  });

  const query = params.toString();

  return request<Event[]>(
    `/events${query ? `?${query}` : ''}`,
  );
}

export async function getEventById(id: number): Promise<Event> {
  if (USE_MOCKS) {
    const event = mockEvents.find(item => item.id === id);

    if (!event) {
      throw {
        code: 'NOT_FOUND',
        message: 'Мероприятие не найдено',
      } satisfies ValidationError;
    }

    return event;
  }

  return request<Event>(`/events/${id}`);
}

export async function createEvent(data: EventInput): Promise<Event> {
  if (USE_MOCKS) {
    const event: Event = {
      ...data,
      id: Math.max(0, ...mockEvents.map(item => item.id)) + 1,
      created_at: new Date().toISOString(),
    };

    mockEvents.push(event);

    return event;
  }

  return request<Event>('/events', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateEvent(
  id: number,
  data: EventInput,
): Promise<Event> {
  if (USE_MOCKS) {
    const index = mockEvents.findIndex(item => item.id === id);

    if (index === -1) {
      throw {
        code: 'NOT_FOUND',
        message: 'Мероприятие не найдено',
      } satisfies ValidationError;
    }

    mockEvents[index] = {
      ...mockEvents[index],
      ...data,
    };

    return mockEvents[index];
  }

  return request<Event>(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteEvent(id: number): Promise<void> {
  if (USE_MOCKS) {
    const exists = mockEvents.some(item => item.id === id);

    if (!exists) {
      throw {
        code: 'NOT_FOUND',
        message: 'Мероприятие не найдено',
      } satisfies ValidationError;
    }

    mockEvents = mockEvents.filter(item => item.id !== id);

    return;
  }

  return request<void>(`/events/${id}`, {
    method: 'DELETE',
  });
}
