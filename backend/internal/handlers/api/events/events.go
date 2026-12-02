package events

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
	"whenly/internal/models"
	"whenly/internal/repository"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
)

func GetAllEvents(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`[]`))
}

func GetEventById(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	id_return := `{"id":"` + id + `"}`
	_, _ = w.Write([]byte(id_return))
}

func validateRequiredText(fields map[string]string, key, value string, max int) {
	if validateisBlank(fields, key, value) {
		return
	}
	validateMaxLength(fields, key, value, max)
}

func validateisBlank(fields map[string]string, key, value string) bool {
	blank := strings.TrimSpace(value) == ""
	if blank {
		fields[key] = "Заполните поле"
	}
	return blank
}

func validateMaxLength(fields map[string]string, key, value string, max int) bool {
	tooLong := utf8.RuneCountInString(value) > max
	if tooLong {
		fields[key] = fmt.Sprintf("Максимум %d символов", max)
	}
	return tooLong
}

func validateEventDate(fields map[string]string, value string) {
	date, err := time.Parse(time.DateOnly, value)
	if err != nil || date.Year() < 1 {
		fields["event_date"] = "Укажите корректную дату в формате ГГГГ-ММ-ДД"
	}
}

func validateCategory(fields map[string]string, value string) {
	for _, category := range models.Categories {
		if category.Id == value {
			return
		}
	}
	fields["category"] = "Выберите категорию из списка"
}

func validateEventInputFields(input models.EventInput) map[string]string {
	fields := make(map[string]string)
	validateRequiredText(fields, "title", input.Title, 200)
	validateRequiredText(fields, "location", input.Location, 200)
	validateMaxLength(fields, "description", input.Description, 2000)
	validateEventDate(fields, input.EventDate)
	validateCategory(fields, input.Category)
	return fields
}

func writeValidationError(w http.ResponseWriter, fields map[string]string) {
	response := map[string]any{
		"code":    "VALIDATION_ERROR",
		"message": "Поля заполнены некорректно",
		"fields":  fields,
	}

	writeJSON(w, http.StatusBadRequest, response)
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)

	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Printf("Ошибка записи ответа: %v", err)
	}
}

func PostEvent(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	var input models.EventInput
	err := json.NewDecoder(r.Body).Decode(&input)

	if err != nil {
		writeValidationError(w, map[string]string{
			"body": "Некорректный json с данными мероприятия",
		})
		return
	}

	fields_errors := validateEventInputFields(input)

	if len(fields_errors) > 0 {
		writeValidationError(w, fields_errors)
		return
	}

	id, createdAt, err := repo.Create(r.Context(), input)
	w.Header().Set("Content-Type", "application/json")

	if err != nil {
		log.Printf("Ошибка создания события: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		if err := json.NewEncoder(w).Encode(map[string]string{
			"code":    "INTERNAL_ERROR",
			"message": "Не удалось создать событие",
		}); err != nil {
			log.Printf("Ошибка записи ответа: %v", err)
		}
		return
	}

	response := map[string]any{
		"id":          id,
		"title":       input.Title,
		"event_date":  input.EventDate,
		"location":    input.Location,
		"description": input.Description,
		"category":    input.Category,
		"created_at":  createdAt.UTC(),
	}

	w.WriteHeader(http.StatusCreated)
	if err := json.NewEncoder(w).Encode(response); err != nil {
		log.Printf("Ошибка записи ответа: %v", err)
	}
}

func PutEvent(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	id := chi.URLParam(r, "id")
	int_id, err := strconv.ParseInt(id, 10, 32)
	if int_id <= 0 || err != nil {
		writeValidationError(w, map[string]string{
			"id": "Указан некорректный id",
		})
		return
	}

	var input models.EventInput
	err = json.NewDecoder(r.Body).Decode(&input)

	if err != nil {
		writeValidationError(w, map[string]string{
			"body": "Некорректный json с данными мероприятия",
		})
		return
	}

	fields_errors := validateEventInputFields(input)

	if len(fields_errors) > 0 {
		writeValidationError(w, fields_errors)
		return
	}

	createdAt, err := repo.Update(r.Context(), input, int32(int_id))

	if errors.Is(err, pgx.ErrNoRows) {
		writeJSON(w, http.StatusNotFound, map[string]string{
			"code":    "NOT_FOUND",
			"message": "Мероприятие не найдено",
		})
		return
	}

	if err != nil {
		log.Printf("Ошибка обновления события: %v", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"code":    "INTERNAL_ERROR",
			"message": "Не удалось обновить событие",
		})
		return
	}

	new_fields := map[string]any{
		"id":          int_id,
		"title":       input.Title,
		"event_date":  input.EventDate,
		"location":    input.Location,
		"description": input.Description,
		"category":    input.Category,
		"created_at":  createdAt.UTC(),
	}

	writeJSON(w, http.StatusOK, new_fields)
}

func DeleteEvent(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	id := chi.URLParam(r, "id")
	int_id, err := strconv.ParseInt(id, 10, 32)
	if int_id <= 0 || err != nil {
		writeValidationError(w, map[string]string{
			"id": "Указан некорректный id",
		})
		return
	}

	deleted, err := repo.Delete(r.Context(), int32(int_id))
	if err != nil {
		log.Printf("Ошибка удаления события: %v", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"code":    "INTERNAL_ERROR",
			"message": "Не удалось удалить событие",
		})
		return
	}

	if !deleted {
		writeJSON(w, http.StatusNotFound, map[string]string{
			"code":    "NOT_FOUND",
			"message": "Мероприятие не найдено",
		})
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
