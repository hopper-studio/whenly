package events

import (
	"strings"
	"testing"

	"whenly/internal/models"
)

func TestValidateEventInputFields(t *testing.T) {
	valid := models.EventInput{
		Title:       "Концерт в парке",
		EventDate:   "2026-12-30",
		Location:    "Центральный парк",
		Description: "Вход свободный",
		Category:    "concerts",
	}

	if fields := validateEventInputFields(valid); len(fields) != 0 {
		t.Fatalf("expected no validation errors, got %v", fields)
	}

	cases := []struct {
		name     string
		mutate   func(*models.EventInput)
		wantKeys []string
	}{
		{
			name: "blank required fields",
			mutate: func(in *models.EventInput) {
				in.Title = "   "
				in.Location = ""
				in.EventDate = ""
				in.Category = ""
			},
			wantKeys: []string{"title", "location", "event_date", "category"},
		},
		{
			name: "max length accepts 200 cyrillic runes",
			mutate: func(in *models.EventInput) {
				in.Title = strings.Repeat("я", 200)
			},
		},
		{
			name: "title exceeds max length",
			mutate: func(in *models.EventInput) {
				in.Title = strings.Repeat("я", 201)
			},
			wantKeys: []string{"title"},
		},
		{
			name: "description exceeds max length",
			mutate: func(in *models.EventInput) {
				in.Description = strings.Repeat("a", 2001)
			},
			wantKeys: []string{"description"},
		},
		{
			name: "invalid calendar date",
			mutate: func(in *models.EventInput) {
				in.EventDate = "2026-02-31"
			},
			wantKeys: []string{"event_date"},
		},
		{
			name: "unknown category",
			mutate: func(in *models.EventInput) {
				in.Category = "unknown"
			},
			wantKeys: []string{"category"},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			in := valid
			tc.mutate(&in)
			fields := validateEventInputFields(in)

			if len(fields) != len(tc.wantKeys) {
				t.Fatalf("got errors %v, want keys %v", fields, tc.wantKeys)
			}
			for _, key := range tc.wantKeys {
				if fields[key] == "" {
					t.Fatalf("expected error for %q, got %v", key, fields)
				}
			}
		})
	}
}
