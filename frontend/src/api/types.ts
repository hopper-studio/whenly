
export type CategoryId =
  | 'concert'
  | 'lecture'
  | 'exhibition'
  | 'sport'
  | 'theater'
  | 'festival'
  | 'workshop'
  | 'meetup'
  | 'cinema'
  | 'other';

export interface Event {
  id: number;
  title: string;
  event_date: string;
  location: string;
  description: string;
  category: CategoryId;
  created_at: string;
}

export interface Category {
  id: CategoryId;
  name: string;
}

export interface ValidationError {
  code: 'VALIDATION_ERROR' | 'NOT_FOUND';
  message: string;
  fields?: Record<string, string>;
}

export type EventInput = Omit<Event, 'id' | 'created_at'>;

export interface EventFilters {
  category?: CategoryId;
  date_from?: string;
  date_to?: string;
  upcoming?: boolean;
  sort?: 'asc' | 'desc';
}
