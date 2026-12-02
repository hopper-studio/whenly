package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/jackc/pgx/v5/pgxpool"

	"whenly/internal/handlers/api/categories"
	"whenly/internal/handlers/api/events"
	"whenly/internal/repository"
)

func main() {
	// example of a small app for my favourite backenders <3
	// NB: feel free to change ANYTHING, it's just an example (including file structure)
	// 	   but DON'T forget to mention it in your Pull Request
	port := getEnv("PORT", "8080")
	dbURL := getEnv("DATABASE_URL", "postgres://whenly:secret@localhost:5432/whenly?sslmode=disable")
	staticDir := getEnv("STATIC_DIR", "../frontend/dist")

	// Postgres connection
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatalf("Couldn't create a pool of connections to database: %v", err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		log.Printf("DB is not ready yet (%v)", err)
	} else {
		log.Println("Successfully connected to PostgreSQL")
	}
	repo := repository.NewEventRepository(pool)

	r := chi.NewRouter()

	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	r.Route("/api", func(r chi.Router) {
		r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"status":"ok"}`))
		})

		r.Get("/categories", categories.Get)

		r.Route("/events", func(r chi.Router) {
			r.Get("/", func(w http.ResponseWriter, req *http.Request) {
				events.GetAllEvents(w, req, repo)
			})
			r.Get("/{id}", func(w http.ResponseWriter, req *http.Request) {
				events.GetEventById(w, req, repo)
			})
			r.Post("/", func(w http.ResponseWriter, req *http.Request) {
				events.PostEvent(w, req, repo)
			})
			r.Put("/{id}", func(w http.ResponseWriter, req *http.Request) {
				events.PutEvent(w, req, repo)
			})
			r.Delete("/{id}", func(w http.ResponseWriter, req *http.Request) {
				events.DeleteEvent(w, req, repo)
			})
		})
	})

	// frontend statics
	r.Handle("/*", http.FileServer(http.Dir(staticDir)))

	log.Printf("RUNNING ON http://localhost:%s", port)
	if err := http.ListenAndServe(":"+port, r); err != nil {
		log.Fatalf("Error starting server: %v", err)
	}
}

func getEnv(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok && val != "" {
		return val
	}
	return fallback
}
