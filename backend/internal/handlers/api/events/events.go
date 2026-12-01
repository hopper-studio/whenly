package events

import (
	"net/http"

	"github.com/go-chi/chi/v5"
)

func GetAllEvents(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(`[]`))
}

func GetEventById(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	id_return := `{"id":"` + id + `"}`
	_, _ = w.Write([]byte(id_return))
}

func PostEvent(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
}

func PutEvent(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	id_return := `{"id":"` + id + `"}`
	_, _ = w.Write([]byte(id_return))
}

func DeleteEvent(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)

	id_return := `{"id":"` + id + `"}`
	_, _ = w.Write([]byte(id_return))
}
