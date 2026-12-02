package models

import (
	"time"
)

type Event struct {
	Id          string    `json:"id"`
	Title       string    `json:"title"`
	EventDate   time.Time `json:"event_date"`
	Location    string    `json:"location"`
	Description string    `json:"description"`
	Category    Category  `json:"category"`
	CreatedAt   time.Time `json:"created_at"`
}

type EventInput struct {
	Title       string `json:"title"`
	EventDate   string `json:"event_date"`
	Location    string `json:"location"`
	Description string `json:"description"`
	Category    string `json:"category"`
}
