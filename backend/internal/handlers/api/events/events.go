package events

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"whenly/internal/repository"
)

func parseCategories(rawCategories []string) []string {
	result := make([]string, 0)
	for _, raw := range rawCategories {
		for _, part := range strings.Split(raw, ",") {
			if trimmed := strings.TrimSpace(part); trimmed != "" {
				result = append(result, trimmed)
			}
		}
	}
	return result
}

func GetAllEvents(w http.ResponseWriter, r *http.Request, repo *repository.EventRepository) {
	const errorMessage = "Не удалось получить список событий"
	const defaultPage = 1
	const defaultPageSize = 10
	const maxPageSize = 50

	query := r.URL.Query()

	dateFrom := query.Get("date_from")
	dateTo := query.Get("date_to")

	var parsedFrom, parsedTo time.Time
	var hasFrom, hasTo bool

	fields := make(map[string]string)
	if dateFrom != "" {
		date, err := time.Parse(time.DateOnly, dateFrom)
		if err != nil || date.Year() < 1 {
			fields["date_from"] = "Укажите корректную дату в формате ГГГГ-ММ-ДД"
		} else {
			parsedFrom = date
			hasFrom = true
		}
	}
	if dateTo != "" {
		date, err := time.Parse(time.DateOnly, dateTo)
		if err != nil || date.Year() < 1 {
			fields["date_to"] = "Укажите корректную дату в формате ГГГГ-ММ-ДД"
		} else {
			parsedTo = date
			hasTo = true
		}
	}
	if hasFrom && hasTo && parsedFrom.After(parsedTo) {
		fields["date_to"] = "Дата окончания не может быть раньше даты начала"
	}

	page := query.Get("page")
	pageSize := query.Get("page_size")

	pageParam := int64(defaultPage)
	pageSizeParam := int64(defaultPageSize)

	if page != "" {
		value, err := strconv.ParseInt(page, 10, 32)
		if err != nil || value < 1 {
			fields["page"] = "Номер страницы положительный"
		} else {
			pageParam = value
		}
	}

	if pageSize != "" {
		value, err := strconv.ParseInt(pageSize, 10, 32)
		if err != nil || value < 1 || value > maxPageSize {
			fields["page_size"] = "Количество событий на странице положительное число от 1 до 50"
		} else {
			pageSizeParam = value
		}
	}

	if len(fields) > 0 {
		writeValidationError(w, fields)
		return
	}

	sortParam := query.Get("sort")
	orderParam := query.Get("order")
	if orderParam == "" && (strings.EqualFold(sortParam, "asc") || strings.EqualFold(sortParam, "desc")) {
		orderParam = sortParam
		sortParam = "event_date"
	}

	offsetParam := (pageParam - 1) * pageSizeParam
	filter := repository.EventFilter{
		Categories: parseCategories(query["category"]),
		DateFrom:   dateFrom,
		DateTo:     dateTo,
		Upcoming:   query.Get("upcoming") == "true" || query.Get("upcoming") == "1",
		Search:     strings.TrimSpace(query.Get("search")),
		Sort:       sortParam,
		Order:      orderParam,
		Limit:      pageSizeParam,
		Offset:     offsetParam,
	}

	events, count, err := repo.List(r.Context(), filter)
	if err != nil {
		writeInternalError(w, errorMessage, err)
		return
	}

	items := make([]map[string]any, 0, len(events))
	for _, event := range events {
		item, err := makeEventResponse(event)
		if err != nil {
			writeInternalError(w, errorMessage, err)
			return
		}
		items = append(items, item)
	}

	response := map[string]any{
		"items": items,
		"total": count,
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
