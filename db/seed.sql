INSERT INTO events (title, category, location, event_date, description)
SELECT
    e.title,
    e.category,
    e.location,
    CURRENT_DATE + e.days_offset,
    e.description
FROM jsonb_to_recordset(
    pg_read_file('/seed-data/test_events.json')::jsonb -> 'events'
) AS e (
    title text,
    category text,
    location text,
    days_offset integer,
    description text
)
WHERE e.title NOT IN (
    'Финал чемпионата мира по футболу',
    'День города Апатиты'
);