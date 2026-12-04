package events

import (
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5"

	"whenly/internal/repository"
)

func GetAllEvents(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	const errorMessage = "Не удалось получить список событий"

	query := r.URL.Query()
	filter := repository.EventFilter{
		Category: query.Get("category"),
		DateFrom: query.Get("from"),
		DateTo:   query.Get("to"),
		Upcoming: query.Get("upcoming") == "true" || query.Get("upcoming") == "1",
		Sort:     query.Get("sort"),
		Order:    query.Get("order"),
	}

	events, err := repo.List(r.Context(), filter)
	if err != nil {
		writeInternalError(w, errorMessage, err)
		return
	}

	response := make([]map[string]any, 0, len(events))
	for _, event := range events {
		item, err := makeEventResponse(event)
		if err != nil {
			writeInternalError(w, errorMessage, err)
			return
		}
		response = append(response, item)
	}

	writeJSON(w, http.StatusOK, response)
}

func GetEventById(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	id, ok := readEventID(w, r)
	if !ok {
		return
	}

	const errorMessage = "Не удалось получить событие"
	event, err := repo.GetByID(r.Context(), id)
	if errors.Is(err, pgx.ErrNoRows) {
		writeEventNotFound(w)
		return
	}
	if err != nil {
		writeInternalError(w, errorMessage, err)
		return
	}

	response, err := makeEventResponse(event)
	if err != nil {
		writeInternalError(w, errorMessage, err)
		return
	}

	writeJSON(w, http.StatusOK, response)
}

func PostEvent(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	input, ok := readEventInput(w, r)
	if !ok {
		return
	}

	id, createdAt, err := repo.Create(r.Context(), input)
	if err != nil {
		writeInternalError(w, "Не удалось создать событие", err)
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
		writeInternalError(w, "Не удалось обновить событие", err)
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
		writeInternalError(w, "Не удалось удалить событие", err)
		return
	}

	if !deleted {
		writeEventNotFound(w)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
