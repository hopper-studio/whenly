package events

import (
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"whenly/internal/models"
)

func validateEventInputFields(input models.EventInput) map[string]string {
	fields := make(map[string]string)
	validateRequiredText(fields, "title", input.Title, 200)
	validateRequiredText(fields, "location", input.Location, 200)
	validateMaxLength(fields, "description", input.Description, 2000)
	validateEventDate(fields, input.EventDate)
	validateCategory(fields, input.Category)
	return fields
}

func validateRequiredText(fields map[string]string, key, value string, max int) {
	if validateNotBlank(fields, key, value) {
		validateMaxLength(fields, key, value, max)
	}
}

func validateNotBlank(fields map[string]string, key, value string) bool {
	if strings.TrimSpace(value) != "" {
		return true
	}
	fields[key] = "Заполните поле"
	return false
}

func validateMaxLength(fields map[string]string, key, value string, max int) {
	if utf8.RuneCountInString(value) > max {
		fields[key] = fmt.Sprintf("Максимум %d символов", max)
	}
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
