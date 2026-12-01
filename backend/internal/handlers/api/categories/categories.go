package categories

import (
	"encoding/json"
	"net/http"
	"whenly/internal/models"
)

func Get(w http.ResponseWriter, r *http.Request) {
	m := models.Categories

	data, err := json.Marshal(m)
	if err != nil {
		http.Error(w, err.Error(), 500)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}
