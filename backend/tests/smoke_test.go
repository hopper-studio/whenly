//go:build smoke

package tests

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"maps"
	"net/http"
	"net/url"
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

type eventIDResponse struct {
	ID int32 `json:"id"`
}

type eventResponse struct {
	ID int32 `json:"id"`
	models.EventInput
}

type eventListResponse struct {
	Items []eventResponse `json:"items"`
	Total int             `json:"total"`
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
	scenarioTest.Run("UpcomingEvents", scenario.upcomingEvents)
	scenarioTest.Run("CategoryAndDateRange", scenario.categoryAndDateRange)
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
	eventTitle := fmt.Sprintf("Smoke event %d", currentTime.UnixNano())
	eventInput := smokeEventInput(eventTitle, currentTime.Format(time.DateOnly), "concerts")
	createdEventID := scenario.createEvent(subtest, eventInput)
	eventURL := scenario.eventURL(createdEventID)

	var retrievedEvent eventResponse
	smokeRequest(subtest, scenario.httpClient, http.MethodGet, eventURL, http.StatusOK, nil, &retrievedEvent)
	if retrievedEvent.ID != createdEventID || retrievedEvent.EventInput != eventInput {
		subtest.Fatalf("GET %s: got ID %d and fields %+v, want ID %d and fields %+v",
			eventURL, retrievedEvent.ID, retrievedEvent.EventInput, createdEventID, eventInput)
	}
}

func (scenario eventSmokeScenario) upcomingEvents(subtest *testing.T) {
	currentTime := time.Now().UTC()
	titlePrefix := fmt.Sprintf("Smoke upcoming %d", currentTime.UnixNano())
	yesterday := currentTime.AddDate(0, 0, -1).Format(time.DateOnly)
	today := currentTime.Format(time.DateOnly)
	tomorrow := currentTime.AddDate(0, 0, 1).Format(time.DateOnly)

	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" yesterday", yesterday, "concerts"))
	todayEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" today", today, "concerts"))
	tomorrowEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" tomorrow", tomorrow, "concerts"))

	upcomingEvents := scenario.listEvents(subtest, url.Values{
		"upcoming": {"true"},
		"search":   {titlePrefix},
	})
	expectEventList(subtest, upcomingEvents, map[int32]string{
		todayEventID:    today,
		tomorrowEventID: tomorrow,
	})
}

func (scenario eventSmokeScenario) categoryAndDateRange(subtest *testing.T) {
	const selectedCategory = "concerts"
	currentTime := time.Now().UTC()
	titlePrefix := fmt.Sprintf("Smoke date range %d", currentTime.UnixNano())
	dateBeforeRange := currentTime.AddDate(0, 0, -1).Format(time.DateOnly)
	rangeStart := currentTime.Format(time.DateOnly)
	dateInsideRange := currentTime.AddDate(0, 0, 1).Format(time.DateOnly)
	rangeEnd := currentTime.AddDate(0, 0, 2).Format(time.DateOnly)
	dateAfterRange := currentTime.AddDate(0, 0, 3).Format(time.DateOnly)
	dateWithoutEvents := currentTime.AddDate(0, 0, 4).Format(time.DateOnly)

	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" before range", dateBeforeRange, selectedCategory))
	rangeStartID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" at start", rangeStart, selectedCategory))
	rangeEndID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" at end", rangeEnd, selectedCategory))
	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" after range", dateAfterRange, selectedCategory))
	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" other category", dateInsideRange, "sport"))

	filters := url.Values{
		"category":  {selectedCategory},
		"date_from": {rangeStart},
		"date_to":   {rangeEnd},
		"search":    {titlePrefix},
	}
	filteredEvents := scenario.listEvents(subtest, filters)
	expectEventList(subtest, filteredEvents, map[int32]string{
		rangeStartID: rangeStart,
		rangeEndID:   rangeEnd,
	})

	filters.Set("date_from", dateWithoutEvents)
	filters.Set("date_to", dateWithoutEvents)
	emptyEvents := scenario.listEvents(subtest, filters)
	expectEventList(subtest, emptyEvents, map[int32]string{})
}

func smokeEventInput(title, eventDate, category string) models.EventInput {
	return models.EventInput{
		Title:       title,
		EventDate:   eventDate,
		Location:    "Smoke test location",
		Description: "Created by the event API smoke test",
		Category:    category,
	}
}

func (scenario eventSmokeScenario) createEvent(subtest *testing.T, eventInput models.EventInput) int32 {
	subtest.Helper()

	eventJSON, encodeError := json.Marshal(eventInput)
	if encodeError != nil {
		subtest.Fatalf("POST /api/events: encode JSON: %v", encodeError)
	}

	eventsURL := scenario.baseURL + "/api/events"
	requestBody := bytes.NewReader(eventJSON)
	var createdEvent eventIDResponse
	smokeRequest(subtest, scenario.httpClient, http.MethodPost, eventsURL, http.StatusCreated, requestBody, &createdEvent)
	if createdEvent.ID <= 0 {
		subtest.Fatalf("POST /api/events: got ID %d, want a positive ID", createdEvent.ID)
	}
	cleanup := eventCleanup{
		parentTest: scenario.parentTest,
		httpClient: scenario.httpClient,
		eventURL:   scenario.eventURL(createdEvent.ID),
	}
	scenario.parentTest.Cleanup(cleanup.deleteEvent)
	return createdEvent.ID
}

func (scenario eventSmokeScenario) eventURL(eventID int32) string {
	return fmt.Sprintf("%s/api/events/%d", scenario.baseURL, eventID)
}

func (scenario eventSmokeScenario) listEvents(subtest *testing.T, filters url.Values) eventListResponse {
	subtest.Helper()

	listURL := scenario.baseURL + "/api/events?" + filters.Encode()
	eventList := eventListResponse{Total: -1}
	smokeRequest(subtest, scenario.httpClient, http.MethodGet, listURL, http.StatusOK, nil, &eventList)
	if eventList.Items == nil || eventList.Total < 0 {
		subtest.Fatalf("GET %s: expected an items array and a non-negative total, got %+v", listURL, eventList)
	}
	return eventList
}

func expectEventList(subtest *testing.T, eventList eventListResponse, expectedDatesByID map[int32]string) {
	subtest.Helper()

	actualDatesByID := make(map[int32]string, len(eventList.Items))
	for _, event := range eventList.Items {
		actualDatesByID[event.ID] = event.EventDate
	}
	expectedCount := len(expectedDatesByID)
	if eventList.Total != expectedCount || len(eventList.Items) != expectedCount || !maps.Equal(actualDatesByID, expectedDatesByID) {
		subtest.Fatalf("got total %d and %d items with dates by ID %v, want total %d and %d items with dates by ID %v",
			eventList.Total, len(eventList.Items), actualDatesByID, expectedCount, expectedCount, expectedDatesByID)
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
