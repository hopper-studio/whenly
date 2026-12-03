package repository

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"whenly/internal/models"
)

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

func (repo *EventRepository) List(ctx context.Context) ([]models.Event, error) {
	rows, err := repo.pool.Query(ctx, selectEvents)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	events := make([]models.Event, 0)
	for rows.Next() {
		event, err := scanEvent(rows)
		if err != nil {
			return nil, err
		}

		events = append(events, event)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return events, nil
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
