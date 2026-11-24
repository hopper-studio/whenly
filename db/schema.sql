-- TODO: add CREATE TABLE events and indexes from ARCHITECTURE.md
CREATE TABLE IF NOT EXISTS events(
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL CHECK(char_length(trim(title)) > 0),
    event_date DATE NOT NULL,
    location VARCHAR(200) NOT NULL CHECK(char_length(trim(location)) > 0),
    description VARCHAR(2000) NOT NULL DEFAULT '',
    category VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_date 
    ON events(event_date);

CREATE INDEX IF NOT EXISTS idx_events_category_date 
    ON events (category, event_date);
