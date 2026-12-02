package events

import (
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"

	"whenly/internal/repository"
)

func GetAllEvents(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	events, err := repo.List(r.Context())
	if err != nil {
		writeDatabaseError(w, "Не удалось получить список событий", err)
		return
	}

	response := make([]map[string]any, 0, len(events))
	for _, event := range events {
		item, err := makeEventResponse(event)
		if err != nil {
			writeDatabaseError(w, "Не удалось получить список событий", err)
			return
		}
		response = append(response, item)
	}

	writeJSON(w, http.StatusOK, response)
}

func GetEventById(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	id_return := `{"id":"` + id + `"}`
	_, _ = w.Write([]byte(id_return))
}

func PostEvent(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	input, ok := readEventInput(w, r)
	if !ok {
		return
	}

	id, createdAt, err := repo.Create(r.Context(), input)
	if err != nil {
		writeDatabaseError(w, "Не удалось создать событие", err)
		return
	}

	writeEventResponse(w, http.StatusCreated, id, input, createdAt)
}

func PutEvent(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	id, ok := readEventID(w, r)
	if !ok {
		return
	}

	input, ok := readEventInput(w, r)
	if !ok {
		return
	}

	createdAt, err := repo.Update(r.Context(), input, id)
	if errors.Is(err, pgx.ErrNoRows) {
		writeEventNotFound(w)
		return
	}

	if err != nil {
		writeDatabaseError(w, "Не удалось обновить событие", err)
		return
	}

	writeEventResponse(w, http.StatusOK, id, input, createdAt)
}

func DeleteEvent(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	id, ok := readEventID(w, r)
	if !ok {
		return
	}

	deleted, err := repo.Delete(r.Context(), id)
	if err != nil {
		writeDatabaseError(w, "Не удалось удалить событие", err)
		return
	}

	if !deleted {
		writeEventNotFound(w)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
