package events

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"whenly/internal/models"
)

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("Ошибка записи ответа: %v", err)
	}
}

func writeValidationError(w http.ResponseWriter, fields map[string]string) {
	writeJSON(w, http.StatusBadRequest, map[string]any{
		"code":    "VALIDATION_ERROR",
		"message": "Поля заполнены некорректно",
		"fields":  fields,
	})
}

func writeEventNotFound(w http.ResponseWriter) {
	writeJSON(w, http.StatusNotFound, map[string]string{
		"code":    "NOT_FOUND",
		"message": "Мероприятие не найдено",
	})
}

func writeDatabaseError(w http.ResponseWriter, message string, err error) {
	log.Printf("%s: %v", message, err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{
		"code":    "INTERNAL_ERROR",
		"message": message,
	})
}

func writeEventResponse(w http.ResponseWriter, status int, id int32, input models.EventInput, createdAt time.Time) {
	writeJSON(w, status, map[string]any{
		"id":          id,
		"title":       input.Title,
		"event_date":  input.EventDate,
		"location":    input.Location,
		"description": input.Description,
		"category":    input.Category,
		"created_at":  createdAt.UTC(),
	})
}

func makeEventResponse(event models.Event) (map[string]any, error) {
	id, err := strconv.ParseInt(event.Id, 10, 32)
	if err != nil {
		return nil, err
	}

	return map[string]any{
		"id":          int32(id),
		"title":       event.Title,
		"event_date":  event.EventDate.Format(time.DateOnly),
		"location":    event.Location,
		"description": event.Description,
		"category":    event.Category.Id,
		"created_at":  event.CreatedAt.UTC(),
	}, nil
}
