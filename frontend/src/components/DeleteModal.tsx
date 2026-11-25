
import type { Event } from '../api/types';

interface DeleteModalProps {
  event: Event;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function DeleteModal({
  event,
  onConfirm,
  onCancel,
}: DeleteModalProps) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <section
        className="modal delete-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="delete-icon">!</div>

        <h2 id="delete-title">Удалить мероприятие?</h2>

        <p>
          Вы действительно хотите удалить
          {' '}
          <strong>{event.title}</strong>?
        </p>

        <p className="delete-warning">
          Это действие нельзя отменить.
        </p>

        <div className="form-actions">
          <button
            className="btn btn-secondary"
            onClick={onCancel}
          >
            Отмена
          </button>

          <button
            className="btn btn-danger"
            onClick={onConfirm}
          >
            Удалить
          </button>
        </div>
      </section>
    </div>
  );
}
