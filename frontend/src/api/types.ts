export interface Event {
  id: number;
  title: string;
  event_date: string;
  location: string;
  description: string;
  category: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
}

export interface ValidationError {
  code: 'VALIDATION_ERROR' | 'NOT_FOUND';
  message: string;
  fields?: Record<string, string>;
}

export type EventInput = Omit<Event, 'id' | 'created_at'>;

export interface EventFilters {
  category?: string[];
  search?: string;
  date_from?: string;
  date_to?: string;
  upcoming?: boolean;
  sort?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

export interface EventsResponse {
  items: Event[];
  total: number;
}
