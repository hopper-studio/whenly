import type {
  Event,
  Category,
  EventInput,
  EventFilters,
  ValidationError,
  EventsResponse
} from './types';

const API_URL = '/api';

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true';

const categories: Category[] = [
  { id: 'concerts', name: 'Концерты' },
  { id: 'workshops', name: 'Мастер-классы' },
  { id: 'sport', name: 'Спорт' },
  { id: 'humor', name: 'Юмор' },
  { id: 'open-days', name: 'Дни открытых дверей' },
  { id: 'entertainment', name: 'Развлечения' },
  { id: 'culture', name: 'Культура' },
  { id: 'exhibitions', name: 'Выставки' },
  { id: 'city-holidays', name: 'Городские праздники' },
  { id: 'cinema', name: 'Кино' },
  { id: 'excursions', name: 'Экскурсии' },
];

const mockEvents: Event[] = [
  {
    id: 1,
    title: 'Вечер живой музыки',
    event_date: '2027-01-15',
    location: 'Главный концертный зал',
    description: 'Вечер живой музыки с участием местных исполнителей.',
    category: 'concerts',
    created_at: '2026-11-20T12:00:00Z',
  },
  {
    id: 2,
    title: 'Мастер-класс по керамике',
    event_date: '2027-01-18',
    location: 'Творческая мастерская',
    description: 'Практическое занятие по созданию керамических изделий.',
    category: 'workshops',
    created_at: '2026-11-21T12:00:00Z',
  },
  {
    id: 3,
    title: 'Городской забег',
    event_date: '2027-01-22',
    location: 'Центральный парк',
    description: 'Спортивное мероприятие для участников любого уровня подготовки.',
    category: 'sport',
    created_at: '2026-11-22T12:00:00Z',
  },
  {
    id: 4,
    title: 'Выставка современного искусства',
    event_date: '2027-01-25',
    location: 'Городская галерея',
    description: 'Работы современных художников и авторские инсталляции.',
    category: 'exhibitions',
    created_at: '2026-11-23T12:00:00Z',
  },
  {
    id: 5,
    title: 'Открытый стендап-вечер',
    event_date: '2027-01-28',
    location: 'Культурный центр',
    description: 'Вечер юмора с выступлениями начинающих комиков.',
    category: 'humor',
    created_at: '2026-11-24T12:00:00Z',
  },
  {
    id: 6,
    title: 'День открытых дверей',
    event_date: '2027-02-01',
    location: 'Городской университет',
    description: 'Знакомство с образовательными программами и преподавателями.',
    category: 'open-days',
    created_at: '2026-11-25T12:00:00Z',
  },
  {
    id: 7,
    title: 'Городской фестиваль',
    event_date: '2027-02-05',
    location: 'Центральная площадь',
    description: 'Музыка, развлечения и активности для всей семьи.',
    category: 'entertainment',
    created_at: '2026-11-26T12:00:00Z',
  },
  {
    id: 8,
    title: 'Лекция об истории города',
    event_date: '2027-02-08',
    location: 'Исторический музей',
    description: 'Познавательная лекция об истории и развитии города.',
    category: 'culture',
    created_at: '2026-11-27T12:00:00Z',
  },
  {
    id: 9,
    title: 'Праздник на городской площади',
    event_date: '2027-02-12',
    location: 'Центральная площадь',
    description: 'Праздничная программа, музыка и городские активности.',
    category: 'city-holidays',
    created_at: '2026-11-28T12:00:00Z',
  },
  {
    id: 10,
    title: 'Вечер авторского кино',
    event_date: '2027-02-15',
    location: 'Кинотеатр «Центральный»',
    description: 'Показ авторского фильма и обсуждение после сеанса.',
    category: 'cinema',
    created_at: '2026-11-29T12:00:00Z',
  },
  {
    id: 11,
    title: 'Экскурсия по старому городу',
    event_date: '2027-02-18',
    location: 'Сбор у городской ратуши',
    description: 'Пешеходная экскурсия по историческим улицам города.',
    category: 'excursions',
    created_at: '2026-11-30T12:00:00Z',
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
  if (USE_MOCKS) {
    return [...categories];
  }

  return request<Category[]>('/categories');
}

export async function getEvents(
  filters: EventFilters = {},
): Promise<EventsResponse> {
  if (USE_MOCKS) {
    let result = [...mockEvents];

    if (filters.category?.length) {
      result = result.filter(
        event => filters.category!.includes(event.category),
      );
    }

    if (filters.search) {
      const query = filters.search.toLocaleLowerCase();
      result = result.filter(event => event.title.toLocaleLowerCase().includes(query));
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

    const total = result.length;
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const pageSize = filters.page_size && filters.page_size > 0 ? filters.page_size : 10;
    const start = (page - 1) * pageSize;

    return {
      items: result.slice(start, start + pageSize),
      total,
    };
  }

  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === '') return;
    if (key === 'category' && Array.isArray(value)) {
      value.forEach((category) => params.append('category', category));
    } else {
      params.append(key, String(value));
    }
  });

  const query = params.toString();

  return request<EventsResponse>(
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
    const index = mockEvents.findIndex(item => item.id === id);

    if (index === -1) {
      throw {
        code: 'NOT_FOUND',
        message: 'Мероприятие не найдено',
      } satisfies ValidationError;
    }

    mockEvents.splice(index, 1);

    return;
  }

  return request<void>(`/events/${id}`, {
    method: 'DELETE',
  });
}
