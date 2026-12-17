//go:build smoke

package tests

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"

	"whenly/internal/models"
)

type eventSmokeScenario struct {
	parentTest *testing.T
	httpClient *http.Client
	baseURL    string
}

type createdEventID struct {
	ID int32 `json:"id"`
}

type eventResponse struct {
	ID int32 `json:"id"`
	models.EventInput
}

type eventCleanup struct {
	parentTest *testing.T
	httpClient *http.Client
	eventURL   string
}

func TestEventsAPISmoke(scenarioTest *testing.T) {
	baseURL := os.Getenv("SMOKE_BASE_URL")
	if baseURL == "" {
		baseURL = "http://localhost:8080"
	}
	scenario := eventSmokeScenario{
		parentTest: scenarioTest,
		httpClient: &http.Client{Timeout: 5 * time.Second},
		baseURL:    strings.TrimRight(baseURL, "/"),
	}

	scenarioTest.Run("HealthAndCategories", scenario.healthAndCategories)
	scenarioTest.Run("CreateAndGetEvent", scenario.createAndGetEvent)
}

func (scenario eventSmokeScenario) healthAndCategories(subtest *testing.T) {
	healthURL := scenario.baseURL + "/api/health"
	smokeRequest(subtest, scenario.httpClient, http.MethodGet, healthURL, http.StatusOK, nil, nil)

	categoriesURL := scenario.baseURL + "/api/categories"
	var categories []models.Category
	smokeRequest(subtest, scenario.httpClient, http.MethodGet, categoriesURL, http.StatusOK, nil, &categories)
	if len(categories) == 0 {
		subtest.Fatal("GET /api/categories: expected a non-empty list of categories")
	}
}

func (scenario eventSmokeScenario) createAndGetEvent(subtest *testing.T) {
	currentTime := time.Now().UTC()
	eventInput := models.EventInput{
		Title:       fmt.Sprintf("Smoke event %d", currentTime.UnixNano()),
		EventDate:   currentTime.Format(time.DateOnly),
		Location:    "Smoke test location",
		Description: "Created by the event API smoke test",
		Category:    "concerts",
	}

	eventJSON, encodeError := json.Marshal(eventInput)
	if encodeError != nil {
		subtest.Fatalf("POST /api/events: encode JSON: %v", encodeError)
	}

	eventsURL := scenario.baseURL + "/api/events"
	requestBody := bytes.NewReader(eventJSON)
	var createdEvent createdEventID
	smokeRequest(subtest, scenario.httpClient, http.MethodPost, eventsURL, http.StatusCreated, requestBody, &createdEvent)
	if createdEvent.ID <= 0 {
		subtest.Fatalf("POST /api/events: got ID %d, want a positive ID", createdEvent.ID)
	}
	eventURL := fmt.Sprintf("%s/%d", eventsURL, createdEvent.ID)
	cleanup := eventCleanup{
		parentTest: scenario.parentTest,
		httpClient: scenario.httpClient,
		eventURL:   eventURL,
	}
	scenario.parentTest.Cleanup(cleanup.deleteEvent)

	var retrievedEvent eventResponse
	smokeRequest(subtest, scenario.httpClient, http.MethodGet, eventURL, http.StatusOK, nil, &retrievedEvent)
	if retrievedEvent.ID != createdEvent.ID || retrievedEvent.EventInput != eventInput {
		subtest.Fatalf("GET %s: got ID %d and fields %+v, want ID %d and fields %+v",
			eventURL, retrievedEvent.ID, retrievedEvent.EventInput, createdEvent.ID, eventInput)
	}
}

func (cleanup eventCleanup) deleteEvent() {
	smokeRequest(cleanup.parentTest, cleanup.httpClient, http.MethodDelete, cleanup.eventURL, http.StatusNoContent, nil, nil)
}

func smokeRequest(
	test *testing.T, httpClient *http.Client,
	method, requestURL string, expectedStatus int,
	requestBody io.Reader, responseTarget any,
) {
	test.Helper()

	request, requestError := http.NewRequest(method, requestURL, requestBody)
	if requestError != nil {
		test.Fatalf("%s %s: build request: %v", method, requestURL, requestError)
	}
	if requestBody != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	response, transportError := httpClient.Do(request)
	if transportError != nil {
		test.Fatalf("%s %s: %v", method, requestURL, transportError)
	}
	defer response.Body.Close()

	if response.StatusCode != expectedStatus {
		test.Fatalf("%s %s: got status %d, want %d", method, requestURL, response.StatusCode, expectedStatus)
	}
	if responseTarget != nil {
		if decodeError := json.NewDecoder(response.Body).Decode(responseTarget); decodeError != nil {
			test.Fatalf("%s %s: decode JSON: %v", method, requestURL, decodeError)
		}
	}
}
