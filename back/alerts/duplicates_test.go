package alerts

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"testing"
)

func TestCompareReports(t *testing.T) {
	rows := []Alert{
		{Incident: Incident{ID: "1", Description: "same", URL: "link"}},
		{Incident: Incident{ID: "2", Description: " same "}},
		{Incident: Incident{ID: "3", Description: "near", URL: "link"}},
		{}, {},
	}
	var index similarityIndex
	if err := json.Unmarshal([]byte(fmt.Sprintf(`{"threshold":0.9,"pairs":[{"a":"%x","b":"%x","score":0.93}]}`, sha256.Sum256([]byte("same")), sha256.Sum256([]byte("near")))), &index); err != nil {
		t.Fatal(err)
	}
	s := compareReports(rows, index)
	if s.Records != 5 || s.Descriptions != 2 || s.ExtraCopies != 1 || s.Links != 1 || s.SharedLinks != 1 || s.SimilarPairs != 1 {
		t.Fatal(s)
	}
	if !rows[0].Matches.include("exact") || rows[2].Matches.include("exact") || rows[3].Matches.include("shared") || !rows[2].Matches.include("similar") || rows[1].Matches.Similar[0].ID != "3" {
		t.Fatal(rows)
	}
}
func TestOnePerSource(t *testing.T) {
	rows := []Alert{
		{Incident: Incident{ID: "1", URL: " https://news.example/a "}, Level: "Unknown"},
		{Incident: Incident{ID: "2", URL: "https://news.example/b"}, Level: "Low"},
		{Incident: Incident{ID: "3", URL: "https://news.example/a"}, Level: "High"},
		{Incident: Incident{ID: "4", URL: "https://news.example/a"}, Level: "High"},
		{Incident: Incident{ID: "5"}, Level: "Unknown"},
		{Incident: Incident{ID: "6", URL: " "}, Level: "Unknown"},
	}
	got := onePerSource(rows)
	if len(got) != 4 || got[0].ID != "2" || got[1].ID != "3" || got[2].ID != "5" || got[3].ID != "6" {
		t.Fatalf("unexpected source selection: %+v", got)
	}
}
func TestOnePerDescription(t *testing.T) {
	rows := []Alert{
		{Incident: Incident{URL: "a", Description: " same "}, Level: "Low"},
		{Incident: Incident{URL: "b", Description: "same"}, Level: "High"},
		{Incident: Incident{URL: "c", Description: "same"}, Level: "High"},
		{Incident: Incident{Description: "Same"}, Level: "Low"},
		{}, {},
	}
	got := onePerDescription(onePerSource(rows))
	if len(got) != 4 || got[0].URL != "b" || got[1].Description != "Same" {
		t.Fatalf("unexpected description grouping: %+v", got)
	}
}
