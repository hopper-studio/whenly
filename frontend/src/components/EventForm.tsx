
import { useState, type FormEvent } from 'react';
import type {
  Event,
  EventInput,
  Category,
} from '../api/types';

interface EventFormProps {
  categories: Category[];
  initialEvent: Event | null;
  onSubmit: (data: EventInput) => Promise<void>;
  onCancel: () => void;
}

export default function EventForm({
  categories,
  initialEvent,
  onSubmit,
  onCancel,
}: EventFormProps) {
  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [eventDate, setEventDate] = useState(
    initialEvent?.event_date ?? ''
  );
  const [location, setLocation] = useState(
    initialEvent?.location ?? ''
  );
  const [description, setDescription] = useState(
    initialEvent?.description ?? ''
  );
  const [category, setCategory] = useState(
    initialEvent?.category ?? categories[0]?.id ?? ''
  );
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    if (!title.trim() || !location.trim() || !eventDate) {
      setError('Заполните все обязательные поля');
      return;
    }

    if (title.trim().length > 200) {
      setError('Название не должно превышать 200 символов');
      return;
    }

    if (location.trim().length > 200) {
      setError('Место не должно превышать 200 символов');
      return;
    }

    if (description.length > 2000) {
      setError('Описание не должно превышать 2000 символов');
      return;
    }

    const data: EventInput = {
      title: title.trim(),
      event_date: eventDate,
      location: location.trim(),
      description: description.trim(),
      category,
    };

    try {
      setSubmitting(true);
      await onSubmit(data);
    } catch {
      setError('Не удалось сохранить мероприятие');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <section
        className="modal form-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="modal-close"
          onClick={onCancel}
          aria-label="Закрыть"
        >
          ×
        </button>

        <h2 id="form-title">
          {initialEvent
            ? 'Редактирование мероприятия'
            : 'Новое мероприятие'}
        </h2>

        <form onSubmit={handleSubmit}>
          <label>
            Название *
            <input
              type="text"
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например, Джазовый вечер"
              required
            />
          </label>

          <label>
            Дата проведения *
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
          </label>

          <label>
            Место проведения *
            <input
              type="text"
              value={location}
              maxLength={200}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Адрес или название места"
              required
            />
          </label>

          <label>
            Категория *
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              {categories.map((item) => (
                <option className={`category-option category-${item.id}`} key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Описание
            <textarea
              value={description}
              maxLength={2000}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Расскажите о мероприятии..."
              rows={5}
            />
            <span className="character-count">
              {description.length}/2000
            </span>
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
              disabled={submitting}
            >
              Отмена
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? 'Сохранение...'
                : initialEvent
                  ? 'Сохранить изменения'
                  : 'Создать мероприятие'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
