package repository

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"whenly/internal/models"
)

type EventFilter struct {
	Categories []string
	DateFrom   string
	DateTo     string
	Upcoming   bool
	Search     string
	Sort       string
	Order      string
	Limit      int64
	Offset     int64
}

type EventRepository struct {
	pool *pgxpool.Pool
}

func NewEventRepository(db_pool *pgxpool.Pool) *EventRepository {
	repo := EventRepository{pool: db_pool}
	return &repo
}

func (repo *EventRepository) Create(ctx context.Context, input models.EventInput) (int32, time.Time, error) {
	const query = ` 
				INSERT INTO events (title, event_date, location, description, category)
				VALUES ($1, $2::text::date, $3, $4, $5)
        		RETURNING id, created_at 
	`

	var id int32
	var createdAte time.Time

	err := repo.pool.QueryRow(
		ctx,
		query,
		input.Title,
		input.EventDate,
		input.Location,
		input.Description,
		input.Category,
	).Scan(&id, &createdAte)

	return id, createdAte, err
}

func (repo *EventRepository) Update(ctx context.Context, input models.EventInput, id int32) (time.Time, error) {
	const query = `
				UPDATE events
				SET title = $1,
					event_date = $2::text::date,
					location = $3,
					description = $4,
					category = $5
				WHERE id = $6
				RETURNING created_at	
	`

	var createdAt time.Time
	err := repo.pool.QueryRow(
		ctx,
		query,
		input.Title,
		input.EventDate,
		input.Location,
		input.Description,
		input.Category,
		id,
	).Scan(&createdAt)

	return createdAt, err
}

func (repo *EventRepository) Delete(ctx context.Context, id int32) (bool, error) {
	const query = `DELETE FROM events WHERE id = $1`
	result, err := repo.pool.Exec(ctx, query, id)
	if err != nil {
		return false, err
	}
	return result.RowsAffected() > 0, nil
}

const selectEvents = `
	SELECT id::text, title, event_date, location, description, category, created_at
	FROM events`

func (repo *EventRepository) buildFilterQuery(filter EventFilter) (string, []any) {
	conditions := make([]string, 0)
	args := make([]any, 0)

	addCondition := func(expr string, val any) {
		if val == nil {
			conditions = append(conditions, expr)
			return
		}
		conditions = append(conditions, fmt.Sprintf(expr, len(args)+1))
		args = append(args, val)
	}

	if len(filter.Categories) > 0 {
		addCondition("category = ANY($%d)", filter.Categories)
	}

	if filter.DateFrom != "" {
		addCondition("event_date >= $%d::date", filter.DateFrom)
	}

	if filter.DateTo != "" {
		addCondition("event_date <= $%d::date", filter.DateTo)
	}

	if filter.Upcoming {
		addCondition("event_date >= CURRENT_DATE", nil)
	}

	if filter.Search != "" {
		withoutSigns := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(filter.Search)
		addCondition(`title ILIKE '%%' || $%d || '%%' ESCAPE '\'`, withoutSigns)
	}

	whereQuery := ""
	if len(conditions) > 0 {
		whereQuery += " WHERE " + strings.Join(conditions, " AND ")
	}

	return whereQuery, args
}
func (repo *EventRepository) List(ctx context.Context, filter EventFilter) ([]models.Event, int, error) {
	whereQuery, args := repo.buildFilterQuery(filter)

	countQuery := "SELECT COUNT(*) FROM events" + whereQuery
	totalCount := 0
	if err := repo.pool.QueryRow(ctx, countQuery, args...).Scan(&totalCount); err != nil {
		return nil, 0, err
	}

	if totalCount == 0 {
		return make([]models.Event, 0), 0, nil
	}

	query := selectEvents + whereQuery

	sortColumns := map[string]string{
		"event_date": "event_date",
		"title":      "title",
		"location":   "location",
		"category":   "category",
		"created_at": "created_at",
	}

	column, exists := sortColumns[filter.Sort]
	if !exists {
		column = "event_date"
	}

	direction := "ASC"
	if strings.EqualFold(filter.Order, "desc") {
		direction = "DESC"
	}

	query += fmt.Sprintf(" ORDER BY %s %s, id %s", column, direction, direction)

	if filter.Limit > 0 {
		query += fmt.Sprintf(" Limit $%d OFFSET $%d", len(args)+1, len(args)+2)
		args = append(args, filter.Limit, filter.Offset)
	}

	rows, err := repo.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	events := make([]models.Event, 0)
	for rows.Next() {
		event, err := scanEvent(rows)
		if err != nil {
			return nil, 0, err
		}

		events = append(events, event)
	}

	if err := rows.Err(); err != nil {
		return nil, 0, err
	}

	return events, totalCount, nil
}

func (repo *EventRepository) GetByID(ctx context.Context, id int32) (models.Event, error) {
	return scanEvent(repo.pool.QueryRow(ctx, selectEvents+" WHERE id = $1", id))
}

func scanEvent(row pgx.Row) (models.Event, error) {
	var event models.Event
	err := row.Scan(
		&event.Id,
		&event.Title,
		&event.EventDate,
		&event.Location,
		&event.Description,
		&event.Category.Id,
		&event.CreatedAt,
	)
	return event, err
}
