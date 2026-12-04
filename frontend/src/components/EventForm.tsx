import { useState, type FormEvent } from 'react';
import type {
  Event,
  EventInput,
  Category,
  ValidationError,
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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (!title.trim()) nextFieldErrors.title = 'Заполните название мероприятия';
    else if (title.trim().length > 200) nextFieldErrors.title = 'Название не должно превышать 200 символов';

    if (!eventDate) nextFieldErrors.event_date = 'Укажите дату проведения';

    if (!location.trim()) nextFieldErrors.location = 'Укажите место проведения';
    else if (location.trim().length > 200) nextFieldErrors.location = 'Место не должно превышать 200 символов';

    if (description.length > 2000) nextFieldErrors.description = 'Описание не должно превышать 2000 символов';
    if (!category) nextFieldErrors.category = 'Выберите категорию';

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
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
    } catch (err) {
      const apiError = err as ValidationError;
      if (apiError?.fields) {
        setFieldErrors(apiError.fields);
      }
      setError(apiError?.message || 'Не удалось сохранить мероприятие');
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
          type="button"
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

        <form onSubmit={handleSubmit} noValidate>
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
            {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
          </label>

          <label>
            Дата проведения *
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
            {fieldErrors.event_date && (
              <span className="field-error">{fieldErrors.event_date}</span>
            )}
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
            {fieldErrors.location && <span className="field-error">{fieldErrors.location}</span>}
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
            {fieldErrors.category && <span className="field-error">{fieldErrors.category}</span>}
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
            {fieldErrors.description && (
              <span className="field-error">{fieldErrors.description}</span>
            )}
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
