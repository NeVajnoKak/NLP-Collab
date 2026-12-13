package main

import (
	"automatic/back/alerts"

	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestAlertFilter(t *testing.T) {
	fixture(t)
	w := httptest.NewRecorder()
	alertHandler().ServeHTTP(w, httptest.NewRequest("GET", "/api/alerts?country=USA&level=Unknown&offset=1", nil))
	var result struct {
		Items  []alerts.Alert
		Total  int
		Counts map[string]int
	}
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil || result.Total != 2 || result.Counts["Unknown"] != 2 || len(result.Items) != 1 || result.Items[0].ID != "1" {
		t.Fatal(w.Body.String())
	}
}

func TestOptionalML(t *testing.T) {
	fixture(t)
	key := alerts.Fingerprint(Incident{Source: "cedb", Category: "Disruptive", Title: "TEST fixture 1"})
	b, _ := json.Marshal(map[string]string{key: "High"})
	if err := os.WriteFile(filepath.Join(dataDir, "severity_predictions.json"), b, 0600); err != nil {
		t.Fatal(err)
	}
	for query, want := range map[string]int{"": 0, "&ml=1": 1} {
		w := httptest.NewRecorder()
		alertHandler().ServeHTTP(w, httptest.NewRequest("GET", "/api/alerts?level=High"+query, nil))
		var result struct {
			Items []alerts.Alert
			Total int
		}
		if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil || result.Total != want || want == 1 && (!result.Items[0].Estimated || result.Items[0].Level != "High") {
			t.Fatal(w.Body.String())
		}
	}
}

func TestCategoryFallback(t *testing.T) {
	fixture(t)
	first := alerts.Fingerprint(Incident{Source: "cedb", Category: "Disruptive", Title: "TEST fixture 1"})
	second := alerts.Fingerprint(Incident{Source: "cedb", Category: "Mixed", Title: "TEST fixture 2"})
	for file, values := range map[string]map[string]string{
		"severity_weighted.json": {first: "High"},
		"severity_category.json": {first: "Medium", second: "Medium"},
	} {
		b, _ := json.Marshal(values)
		if err := os.WriteFile(filepath.Join(dataDir, file), b, 0600); err != nil {
			t.Fatal(err)
		}
	}
	for model, want := range map[string]int{"weighted": 0, "category": 1} {
		w := httptest.NewRecorder()
		alertHandler().ServeHTTP(w, httptest.NewRequest("GET", "/api/alerts?ml=1&model="+model, nil))
		var result struct{ Counts map[string]int }
		if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil || result.Counts["High"] != 1 || result.Counts["Medium"] != want {
			t.Fatal(w.Body.String())
		}
	}
}

func TestExpandedFallback(t *testing.T) {
	fixture(t)
	first := alerts.Fingerprint(Incident{Source: "cedb", Category: "Disruptive", Title: "TEST fixture 1"})
	second := alerts.Fingerprint(Incident{Source: "cedb", Category: "Mixed", Title: "TEST fixture 2"})
	for file, values := range map[string]map[string]string{
		"severity_weighted.json": {first: "High"},
		"severity_category.json": {},
		"severity_four.json":     {},
		"severity_expanded.json": {first: "Medium", second: "Medium"},
	} {
		b, _ := json.Marshal(values)
		if err := os.WriteFile(filepath.Join(dataDir, file), b, 0600); err != nil {
			t.Fatal(err)
		}
	}
	w := httptest.NewRecorder()
	alertHandler().ServeHTTP(w, httptest.NewRequest("GET", "/api/alerts?source=cedb&ml=1&model=expanded", nil))
	var result struct{ Counts map[string]int }
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil || result.Counts["High"] != 1 || result.Counts["Medium"] != 1 {
		t.Fatal(w.Body.String())
	}
}
