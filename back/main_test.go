package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func fixture(t *testing.T) {
	t.Helper()
	old := dataDir
	dataDir = t.TempDir()
	t.Cleanup(func() { dataDir = old })
	rows := []Incident{{ID: "1", Source: "cedb", Date: "2024-01-01", Title: "TEST fixture 1", Countries: []string{"USA", "CAN", "USA"}, Category: "Disruptive", Actor: "Test actor"}, {ID: "2", Source: "cedb", Date: "2024-02-01", Title: "TEST fixture 2", Countries: []string{"USA"}, Category: "Mixed"}, {ID: "3", Source: "cedb", Date: "2025-01-01", Title: "TEST fixture 3", Countries: []string{}, Category: "Mixed"}}
	b, _ := json.Marshal(rows)
	if e := os.WriteFile(filepath.Join(dataDir, "cedb.json"), b, 0600); e != nil {
		t.Fatal(e)
	}
}
func TestSummaryAndFiltering(t *testing.T) {
	fixture(t)
	w := httptest.NewRecorder()
	summary(w, httptest.NewRequest("GET", "/api/summary?source=cedb&from=2024-01-01&to=2024-12-31", nil))
	var a struct {
		Total     int
		Mapped    int
		Countries []Count
	}
	if e := json.Unmarshal(w.Body.Bytes(), &a); e != nil {
		t.Fatal(e)
	}
	if a.Total != 2 || a.Mapped != 2 || len(a.Countries) != 2 || a.Countries[0].Name != "USA" || a.Countries[0].Count != 2 {
		t.Fatalf("bad summary: %+v", a)
	}
	w = httptest.NewRecorder()
	incidents(w, httptest.NewRequest("GET", "/api/incidents?source=cedb&country=CAN&category=Disruptive", nil))
	if !strings.Contains(w.Body.String(), `"total":1`) {
		t.Fatal(w.Body.String())
	}
}
func TestGraphAndCSV(t *testing.T) {
	fixture(t)
	w := httptest.NewRecorder()
	graph(w, httptest.NewRequest("GET", "/api/graph?source=cedb&id=1", nil))
	if !strings.Contains(w.Body.String(), "reported affected country") || !strings.Contains(w.Body.String(), "TEST fixture 1") || strings.Contains(w.Body.String(), "TEST fixture 2") {
		t.Fatal(w.Body.String())
	}
	w = httptest.NewRecorder()
	incidents(w, httptest.NewRequest("GET", "/api/incidents?source=cedb&country=CAN&format=csv", nil))
	if !strings.Contains(w.Body.String(), "TEST fixture 1") || strings.Contains(w.Body.String(), "TEST fixture 2") {
		t.Fatal(w.Body.String())
	}
}
