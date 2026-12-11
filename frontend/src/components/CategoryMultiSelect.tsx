import { useEffect, useRef, useState } from 'react';
import type { Category } from '../api/types';

interface CategoryMultiSelectProps {
  categories: Category[];
  selected: string[];
  onChange: (next: string[]) => void;
}

export default function CategoryMultiSelect({
  categories,
  selected,
  onChange,
}: CategoryMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  function toggleCategory(id: string) {
    if (selected.includes(id)) {
      onChange(selected.filter((item) => item !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  const selectedItems = categories.filter((item) => selected.includes(item.id));

  return (
    <div className="category-multiselect" ref={rootRef}>
      <button
        type="button"
        className={`multiselect-trigger${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="multiselect-value">
          {selectedItems.length === 0 && (
            <span className="multiselect-placeholder">Все категории</span>
          )}

          {selectedItems.length === 1 && (
            <>
              <span className={`category-dot cat-mark-${selectedItems[0].id}`} />
              <span className="multiselect-single">{selectedItems[0].name}</span>
            </>
          )}

          {selectedItems.length > 1 && (
            <>
              <span className="multiselect-dots" aria-hidden="true">
                {selectedItems.slice(0, 4).map((item) => (
                  <span key={item.id} className={`category-dot cat-mark-${item.id}`} />
                ))}
              </span>
              <span className="multiselect-single">Выбрано: {selectedItems.length}</span>
            </>
          )}
        </span>

        <span className="multiselect-controls">
          {selectedItems.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              className="multiselect-clear-icon"
              title="Сбросить категории"
              aria-label="Сбросить категории"
              onClick={(event) => {
                event.stopPropagation();
                onChange([]);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.stopPropagation();
                  onChange([]);
                }
              }}
            >
              ×
            </span>
          )}
          <span className={open ? 'chevron open' : 'chevron'} />
        </span>
      </button>

      {open && (
        <div className="multiselect-popover" role="group" aria-label="Выбор типов событий">
          <div className="multiselect-header">
            <span>Типы событий</span>
            {selectedItems.length > 0 && (
              <button
                type="button"
                className="multiselect-reset-btn"
                onClick={() => onChange([])}
              >
                Сбросить
              </button>
            )}
          </div>

          <div className="multiselect-grid">
            {categories.map((item) => {
              const isChecked = selected.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`multiselect-item${isChecked ? ' is-checked' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleCategory(item.id)}
                  />
                  <span className={`category-dot cat-mark-${item.id}`} />
                  <span className="multiselect-item-text">{item.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
