package events

import (
	"encoding/json"
	"io"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"whenly/internal/models"
)

func readEventID(w http.ResponseWriter, r *http.Request) (int32, bool) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 32)
	if err != nil || id <= 0 {
		writeValidationError(w, map[string]string{
			"id": "Указан некорректный id",
		})
		return 0, false
	}
	return int32(id), true
}

func readEventInput(w http.ResponseWriter, r *http.Request) (models.EventInput, bool) {
	decoder := json.NewDecoder(r.Body)
	var input models.EventInput
	if err := decoder.Decode(&input); err != nil || decoder.Decode(new(json.RawMessage)) != io.EOF {
		writeValidationError(w, map[string]string{
			"body": "Некорректный json с данными мероприятия",
		})
		return models.EventInput{}, false
	}

	fields := validateEventInputFields(input)
	if len(fields) > 0 {
		writeValidationError(w, fields)
		return models.EventInput{}, false
	}
	return input, true
}
