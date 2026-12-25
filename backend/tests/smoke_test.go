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
	"slices"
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

type apiErrorResponse struct {
	Code   string            `json:"code"`
	Fields map[string]string `json:"fields"`
}

type eventValidationResponse struct {
	eventIDResponse
	apiErrorResponse
}

type eventCleanup struct {
	parentTest *testing.T
	httpClient *http.Client
	eventURL   string
}

type searchExpectedEvents struct {
	percentMatch    map[int32]string
	underscoreMatch map[int32]string
	firstPage       map[int32]string
	secondPage      map[int32]string
}

func TestEventsAPISmoke(scenarioTest *testing.T) {
	baseURL := os.Getenv("SMOKE_BASE_URL")
	if baseURL == "" {
		baseURL = "http://localhost:8089"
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
	scenarioTest.Run("SortEvents", scenario.sortEvents)
	scenarioTest.Run("ValidationErrors", scenario.validationErrors)
	scenarioTest.Run("SearchAndPagination", scenario.searchAndPagination)
	scenarioTest.Run("UpdateAndDeleteEvent", scenario.updateAndDeleteEvent)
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
	scenario.expectEvent(subtest, http.MethodGet, createdEventID, nil, eventInput)
}

func (scenario eventSmokeScenario) upcomingEvents(subtest *testing.T) {
	currentTime := time.Now().UTC()
	titlePrefix := fmt.Sprintf("Smoke upcoming %d", currentTime.UnixNano())
	expectedDatesByID := scenario.createEventsForUpcomingFilter(subtest, titlePrefix, currentTime)

	upcomingEvents := scenario.listEvents(subtest, url.Values{
		"upcoming": {"true"},
		"search":   {titlePrefix},
	})
	expectEventList(subtest, upcomingEvents, 2, expectedDatesByID)
}

func (scenario eventSmokeScenario) categoryAndDateRange(subtest *testing.T) {
	const selectedCategory = "concerts"
	rangeStart := time.Now().UTC()
	rangeEnd := rangeStart.AddDate(0, 0, 2)
	titlePrefix := fmt.Sprintf("Smoke date range %d", rangeStart.UnixNano())
	expectedDatesByID := scenario.createEventsForDateRange(subtest, titlePrefix, selectedCategory, rangeStart, rangeEnd)

	filters := url.Values{
		"category":  {selectedCategory},
		"date_from": {rangeStart.Format(time.DateOnly)},
		"date_to":   {rangeEnd.Format(time.DateOnly)},
		"search":    {titlePrefix},
	}
	filteredEvents := scenario.listEvents(subtest, filters)
	expectEventList(subtest, filteredEvents, 2, expectedDatesByID)

	dateWithoutEvents := rangeEnd.AddDate(0, 0, 2).Format(time.DateOnly)
	filters.Set("date_from", dateWithoutEvents)
	filters.Set("date_to", dateWithoutEvents)
	emptyEvents := scenario.listEvents(subtest, filters)
	expectEventList(subtest, emptyEvents, 0, map[int32]string{})
}

func (scenario eventSmokeScenario) sortEvents(subtest *testing.T) {
	currentTime := time.Now().UTC()
	titlePrefix := fmt.Sprintf("Smoke sort %d", currentTime.UnixNano())
	expectedDatesByID, ascendingDates := scenario.createEventsForSorting(subtest, titlePrefix, currentTime)
	descendingDates := slices.Clone(ascendingDates)
	slices.Reverse(descendingDates)

	type eventSortCase struct {
		direction     string
		expectedDates []string
	}
	sortCases := []eventSortCase{
		{direction: "asc", expectedDates: ascendingDates},
		{direction: "desc", expectedDates: descendingDates},
	}
	for _, sortCase := range sortCases {
		sortedEvents := scenario.listEvents(subtest, url.Values{
			"search": {titlePrefix},
			"sort":   {sortCase.direction},
		})
		expectEventList(subtest, sortedEvents, len(expectedDatesByID), expectedDatesByID)

		actualDates := make([]string, 0, len(sortedEvents.Items))
		for _, event := range sortedEvents.Items {
			actualDates = append(actualDates, event.EventDate)
		}
		if !slices.Equal(actualDates, sortCase.expectedDates) {
			subtest.Fatalf("sort=%s: got dates %v, want %v", sortCase.direction, actualDates, sortCase.expectedDates)
		}
	}
}

func (scenario eventSmokeScenario) validationErrors(subtest *testing.T) {
	subtest.Run("EventPayload", scenario.eventValidationErrors)
	subtest.Run("ListFilters", scenario.filterValidationErrors)
}

func (scenario eventSmokeScenario) eventValidationErrors(subtest *testing.T) {
	currentTime := time.Now().UTC()
	eventTitle := fmt.Sprintf("Smoke validation %d", currentTime.UnixNano())
	validEvent := smokeEventInput(eventTitle, currentTime.Format(time.DateOnly), "concerts")

	scenario.expectInvalidEvent(subtest, models.EventInput{}, "title", "event_date", "location", "category")

	longTitle := validEvent
	longTitle.Title = strings.Repeat("a", 201)
	scenario.expectInvalidEvent(subtest, longTitle, "title")

	longLocation := validEvent
	longLocation.Location = strings.Repeat("a", 201)
	scenario.expectInvalidEvent(subtest, longLocation, "location")

	longDescription := validEvent
	longDescription.Description = strings.Repeat("a", 2001)
	scenario.expectInvalidEvent(subtest, longDescription, "description")

	invalidDate := validEvent
	invalidDate.EventDate = "2026-02-31"
	scenario.expectInvalidEvent(subtest, invalidDate, "event_date")

	unknownCategory := validEvent
	unknownCategory.Category = "smoke-unknown-category"
	scenario.expectInvalidEvent(subtest, unknownCategory, "category")
}

func (scenario eventSmokeScenario) filterValidationErrors(subtest *testing.T) {
	scenario.expectInvalidFilters(subtest, url.Values{
		"date_from": {"2026-03-01"},
		"date_to":   {"2026-02-28"},
	}, "date_to")
	scenario.expectInvalidFilters(subtest, url.Values{"page": {"0"}}, "page")
	scenario.expectInvalidFilters(subtest, url.Values{"page": {"abc"}}, "page")
	scenario.expectInvalidFilters(subtest, url.Values{"page_size": {"0"}}, "page_size")
	scenario.expectInvalidFilters(subtest, url.Values{"page_size": {"51"}}, "page_size")
	scenario.expectInvalidFilters(subtest, url.Values{"page_size": {"abc"}}, "page_size")
}

func (scenario eventSmokeScenario) searchAndPagination(subtest *testing.T) {
	currentTime := time.Now().UTC()
	searchMarker := fmt.Sprintf("Smoke search %d", currentTime.UnixNano())
	expectedEvents := scenario.createEventsForSearch(subtest, searchMarker, currentTime)

	percentMatches := scenario.listEvents(subtest, url.Values{
		"search": {strings.ToLower(searchMarker + " 50% Tickets")},
	})
	expectEventList(subtest, percentMatches, 1, expectedEvents.percentMatch)

	underscoreMatches := scenario.listEvents(subtest, url.Values{
		"search": {strings.ToLower(searchMarker + " Hall_A Concert")},
	})
	expectEventList(subtest, underscoreMatches, 1, expectedEvents.underscoreMatch)

	pageFilters := url.Values{
		"search":    {strings.ToLower(searchMarker)},
		"sort":      {"asc"},
		"page":      {"1"},
		"page_size": {"2"},
	}
	firstPage := scenario.listEvents(subtest, pageFilters)
	expectEventList(subtest, firstPage, 4, expectedEvents.firstPage)

	pageFilters.Set("page", "2")
	secondPage := scenario.listEvents(subtest, pageFilters)
	expectEventList(subtest, secondPage, 4, expectedEvents.secondPage)
}

func (scenario eventSmokeScenario) updateAndDeleteEvent(subtest *testing.T) {
	currentTime := time.Now().UTC()
	eventTitle := fmt.Sprintf("Smoke update %d", currentTime.UnixNano())
	originalEvent := smokeEventInput(eventTitle, currentTime.Format(time.DateOnly), "concerts")
	eventID := scenario.createEvent(subtest, originalEvent)

	updatedEvent := originalEvent
	updatedEvent.EventDate = currentTime.AddDate(0, 0, 1).Format(time.DateOnly)
	updateBody := encodeEventInput(subtest, updatedEvent)
	scenario.expectEvent(subtest, http.MethodPut, eventID, updateBody, updatedEvent)
	scenario.expectEvent(subtest, http.MethodGet, eventID, nil, updatedEvent)

	eventURL := scenario.eventURL(eventID)
	smokeRequest(subtest, scenario.httpClient, http.MethodDelete, eventURL, http.StatusNoContent, nil, nil)

	var notFound apiErrorResponse
	smokeRequest(subtest, scenario.httpClient, http.MethodGet, eventURL, http.StatusNotFound, nil, &notFound)
	if notFound.Code != "NOT_FOUND" {
		subtest.Fatalf("GET %s: got error code %q, want NOT_FOUND", eventURL, notFound.Code)
	}
}

func (scenario eventSmokeScenario) createEventsForUpcomingFilter(
	subtest *testing.T, titlePrefix string, currentTime time.Time,
) map[int32]string {
	subtest.Helper()

	yesterday := currentTime.AddDate(0, 0, -1).Format(time.DateOnly)
	today := currentTime.Format(time.DateOnly)
	tomorrow := currentTime.AddDate(0, 0, 1).Format(time.DateOnly)

	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" yesterday", yesterday, "concerts"))
	todayEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" today", today, "concerts"))
	tomorrowEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" tomorrow", tomorrow, "concerts"))
	return map[int32]string{
		todayEventID:    today,
		tomorrowEventID: tomorrow,
	}
}

func (scenario eventSmokeScenario) createEventsForDateRange(
	subtest *testing.T, titlePrefix, selectedCategory string, rangeStart, rangeEnd time.Time,
) map[int32]string {
	subtest.Helper()

	dateBeforeRange := rangeStart.AddDate(0, 0, -1).Format(time.DateOnly)
	startDate := rangeStart.Format(time.DateOnly)
	dateInsideRange := rangeStart.AddDate(0, 0, 1).Format(time.DateOnly)
	endDate := rangeEnd.Format(time.DateOnly)
	dateAfterRange := rangeEnd.AddDate(0, 0, 1).Format(time.DateOnly)

	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" before range", dateBeforeRange, selectedCategory))
	rangeStartID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" at start", startDate, selectedCategory))
	rangeEndID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" at end", endDate, selectedCategory))
	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" after range", dateAfterRange, selectedCategory))
	scenario.createEvent(subtest, smokeEventInput(titlePrefix+" other category", dateInsideRange, "sport"))
	return map[int32]string{
		rangeStartID: startDate,
		rangeEndID:   endDate,
	}
}

func (scenario eventSmokeScenario) createEventsForSorting(
	subtest *testing.T, titlePrefix string, currentTime time.Time,
) (map[int32]string, []string) {
	subtest.Helper()

	earliestDate := currentTime.Format(time.DateOnly)
	middleDate := currentTime.AddDate(0, 0, 1).Format(time.DateOnly)
	latestDate := currentTime.AddDate(0, 0, 2).Format(time.DateOnly)

	middleEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" middle", middleDate, "concerts"))
	latestEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" latest", latestDate, "concerts"))
	earliestEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" earliest", earliestDate, "concerts"))
	return map[int32]string{
		earliestEventID: earliestDate,
		middleEventID:   middleDate,
		latestEventID:   latestDate,
	}, []string{earliestDate, middleDate, latestDate}
}

func (scenario eventSmokeScenario) createEventsForSearch(
	subtest *testing.T, searchMarker string, currentTime time.Time,
) searchExpectedEvents {
	subtest.Helper()

	titlePrefix := "Event " + searchMarker
	percentDate := currentTime.Format(time.DateOnly)
	percentDecoyDate := currentTime.AddDate(0, 0, 1).Format(time.DateOnly)
	underscoreDate := currentTime.AddDate(0, 0, 2).Format(time.DateOnly)
	underscoreDecoyDate := currentTime.AddDate(0, 0, 3).Format(time.DateOnly)

	percentEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" 50% Tickets", percentDate, "concerts"))
	percentDecoyID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" 50X Tickets", percentDecoyDate, "concerts"))
	underscoreEventID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" Hall_A Concert", underscoreDate, "concerts"))
	underscoreDecoyID := scenario.createEvent(subtest, smokeEventInput(titlePrefix+" HallXA Concert", underscoreDecoyDate, "concerts"))
	return searchExpectedEvents{
		percentMatch:    map[int32]string{percentEventID: percentDate},
		underscoreMatch: map[int32]string{underscoreEventID: underscoreDate},
		firstPage: map[int32]string{
			percentEventID: percentDate,
			percentDecoyID: percentDecoyDate,
		},
		secondPage: map[int32]string{
			underscoreEventID: underscoreDate,
			underscoreDecoyID: underscoreDecoyDate,
		},
	}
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

	eventsURL := scenario.baseURL + "/api/events"
	requestBody := encodeEventInput(subtest, eventInput)
	var createdEvent eventIDResponse
	smokeRequest(subtest, scenario.httpClient, http.MethodPost, eventsURL, http.StatusCreated, requestBody, &createdEvent)
	if createdEvent.ID <= 0 {
		subtest.Fatalf("POST /api/events: got ID %d, want a positive ID", createdEvent.ID)
	}
	scenario.registerEventCleanup(createdEvent.ID)
	return createdEvent.ID
}

func encodeEventInput(subtest *testing.T, eventInput models.EventInput) *bytes.Reader {
	subtest.Helper()

	eventJSON, encodeError := json.Marshal(eventInput)
	if encodeError != nil {
		subtest.Fatalf("encode event JSON: %v", encodeError)
	}
	return bytes.NewReader(eventJSON)
}

func (scenario eventSmokeScenario) registerEventCleanup(eventID int32) {
	cleanup := eventCleanup{
		parentTest: scenario.parentTest,
		httpClient: scenario.httpClient,
		eventURL:   scenario.eventURL(eventID),
	}
	scenario.parentTest.Cleanup(cleanup.deleteEvent)
}

func (scenario eventSmokeScenario) expectEvent(
	subtest *testing.T, method string, eventID int32, requestBody io.Reader, expectedEvent models.EventInput,
) {
	subtest.Helper()

	eventURL := scenario.eventURL(eventID)
	var actualEvent eventResponse
	smokeRequest(subtest, scenario.httpClient, method, eventURL, http.StatusOK, requestBody, &actualEvent)
	if actualEvent.ID != eventID || actualEvent.EventInput != expectedEvent {
		subtest.Fatalf("%s %s: got ID %d and fields %+v, want ID %d and fields %+v",
			method, eventURL, actualEvent.ID, actualEvent.EventInput, eventID, expectedEvent)
	}
}

func (scenario eventSmokeScenario) expectInvalidEvent(subtest *testing.T, eventInput models.EventInput, expectedFields ...string) {
	subtest.Helper()

	eventsURL := scenario.baseURL + "/api/events"
	requestBody := encodeEventInput(subtest, eventInput)
	var validation eventValidationResponse
	status := smokeRequest(subtest, scenario.httpClient, http.MethodPost, eventsURL,
		http.StatusBadRequest, requestBody, &validation, http.StatusCreated)
	if status == http.StatusCreated {
		if validation.ID > 0 {
			scenario.registerEventCleanup(validation.ID)
		}
		subtest.Fatalf("POST %s: created event %d with invalid fields %v, want status 400", eventsURL, validation.ID, expectedFields)
	}
	expectValidationFields(subtest, validation.apiErrorResponse, expectedFields)
}

func (scenario eventSmokeScenario) expectInvalidFilters(subtest *testing.T, filters url.Values, expectedField string) {
	subtest.Helper()

	listURL := scenario.baseURL + "/api/events?" + filters.Encode()
	var validation apiErrorResponse
	smokeRequest(subtest, scenario.httpClient, http.MethodGet, listURL, http.StatusBadRequest, nil, &validation)
	expectValidationFields(subtest, validation, []string{expectedField})
}

func expectValidationFields(subtest *testing.T, validation apiErrorResponse, expectedFields []string) {
	subtest.Helper()

	if validation.Code != "VALIDATION_ERROR" {
		subtest.Fatalf("got error code %q, want VALIDATION_ERROR for fields %v", validation.Code, expectedFields)
	}
	for _, expectedField := range expectedFields {
		if validation.Fields[expectedField] == "" {
			subtest.Fatalf("expected a validation error for %q, got fields %v", expectedField, validation.Fields)
		}
	}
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

func expectEventList(subtest *testing.T, eventList eventListResponse, expectedTotal int, expectedDatesByID map[int32]string) {
	subtest.Helper()

	actualDatesByID := make(map[int32]string, len(eventList.Items))
	for _, event := range eventList.Items {
		actualDatesByID[event.ID] = event.EventDate
	}
	expectedCount := len(expectedDatesByID)
	if eventList.Total != expectedTotal || len(eventList.Items) != expectedCount || !maps.Equal(actualDatesByID, expectedDatesByID) {
		subtest.Fatalf("got total %d and %d items with dates by ID %v, want total %d and %d items with dates by ID %v",
			eventList.Total, len(eventList.Items), actualDatesByID, expectedTotal, expectedCount, expectedDatesByID)
	}
}

func (cleanup eventCleanup) deleteEvent() {
	smokeRequest(cleanup.parentTest, cleanup.httpClient, http.MethodDelete, cleanup.eventURL,
		http.StatusNoContent, nil, nil, http.StatusNotFound)
}

func smokeRequest(
	test *testing.T, httpClient *http.Client,
	method, requestURL string, expectedStatus int,
	requestBody io.Reader, responseTarget any, otherExpectedStatuses ...int,
) int {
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

	if response.StatusCode != expectedStatus && !slices.Contains(otherExpectedStatuses, response.StatusCode) {
		acceptedStatuses := append([]int{expectedStatus}, otherExpectedStatuses...)
		test.Fatalf("%s %s: got status %d, want one of %v", method, requestURL, response.StatusCode, acceptedStatuses)
	}
	if responseTarget != nil {
		if decodeError := json.NewDecoder(response.Body).Decode(responseTarget); decodeError != nil {
			test.Fatalf("%s %s: decode JSON: %v", method, requestURL, decodeError)
		}
	}
	return response.StatusCode
}
