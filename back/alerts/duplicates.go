package alerts

import (
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

type similarityIndex struct {
	Snapshot  string
	Threshold float64
	Pairs     []struct {
		A, B  string
		Score float64
	}
}

type duplicateStats struct {
	Records      int     `json:"records"`
	Descriptions int     `json:"descriptions"`
	ExtraCopies  int     `json:"extraCopies"`
	Links        int     `json:"links"`
	SharedLinks  int     `json:"sharedLinks"`
	SimilarPairs int     `json:"similarPairs"`
	Threshold    float64 `json:"threshold"`
	NewsLinks    *int    `json:"newsLinks"`
}
type relatedReport struct {
	ID          string  `json:"id"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Score       float64 `json:"score"`
}
type duplicateInfo struct {
	Exact   int             `json:"exact"`
	Shared  int             `json:"shared"`
	Similar []relatedReport `json:"similar,omitempty"`
}

func (h Handler) loadSimilarity(source string) similarityIndex {
	if source == "" {
		source = "cedb"
	}
	var index similarityIndex
	if source != "cedb" && source != "eurepoc" || h.Read(source+"_similarity.json", &index) != nil {
		return similarityIndex{}
	}
	raw, err := os.ReadFile(filepath.Join(h.DataDir, source+".json"))
	if err != nil || fmt.Sprintf("%x", sha256.Sum256(raw)) != index.Snapshot {
		return similarityIndex{}
	}
	return index
}

// Compare within the entire selection before filtering matches or paginating.
func compareReports(rows []Alert, index similarityIndex) duplicateStats {
	stats := duplicateStats{Records: len(rows), Threshold: index.Threshold}
	descriptions := map[string][]int{}
	links := map[string]int{}
	for i, r := range rows {
		if s := strings.TrimSpace(r.Description); s != "" {
			key := fmt.Sprintf("%x", sha256.Sum256([]byte(s)))
			descriptions[key] = append(descriptions[key], i)
		}
		if u := strings.TrimSpace(r.URL); u != "" {
			links[u]++
		}
	}
	stats.Descriptions = len(descriptions)
	stats.Links = len(links)
	for _, n := range links {
		if n > 1 {
			stats.SharedLinks++
		}
	}
	for _, ids := range descriptions {
		stats.ExtraCopies += len(ids) - 1
		for _, i := range ids {
			rows[i].Matches.Exact = len(ids) - 1
		}
	}
	for i, r := range rows {
		rows[i].Matches.Shared = max(0, links[strings.TrimSpace(r.URL)]-1)
	}
	add := func(ids []int, other Alert, score float64) {
		for _, i := range ids {
			m := &rows[i].Matches
			m.Similar = append(m.Similar, relatedReport{other.ID, other.Title, other.Description, score})
		}
	}
	for _, pair := range index.Pairs {
		a, b := descriptions[pair.A], descriptions[pair.B]
		if len(a) == 0 || len(b) == 0 {
			continue
		}
		stats.SimilarPairs++
		add(a, rows[b[0]], pair.Score)
		add(b, rows[a[0]], pair.Score)
	}
	return stats
}

func (m duplicateInfo) include(mode string) bool {
	switch mode {
	case "exact":
		return m.Exact > 0
	case "shared":
		return m.Shared > 0
	case "similar":
		return len(m.Similar) > 0
	default:
		return true
	}
}

func onePerSource(rows []Alert) []Alert {
	return onePerValue(rows, func(r Alert) string { return r.URL })
}

func onePerDescription(rows []Alert) []Alert {
	return onePerValue(rows, func(r Alert) string { return r.Description })
}

// Input is newest first. Keep the newest record at the highest severity
// for each nonempty value, preserving the order of the chosen records.
func onePerValue(rows []Alert, field func(Alert) string) []Alert {
	rank := map[string]int{"Critical": 4, "High": 3, "Medium": 2, "Low": 1}
	best := make(map[string]int)
	for i, row := range rows {
		key := strings.TrimSpace(field(row))
		if key == "" {
			continue
		}
		if prior, ok := best[key]; !ok || rank[row.Level] > rank[rows[prior].Level] {
			best[key] = i
		}
	}
	out := rows[:0]
	for i, row := range rows {
		if key := strings.TrimSpace(field(row)); key == "" || best[key] == i {
			out = append(out, row)
		}
	}
	return out
}

func (h Handler) newsLinkCount() *int {
	var news []News
	if h.Read("news.json", &news) != nil {
		return nil
	}
	links := map[string]bool{}
	for _, item := range news {
		if link := strings.TrimSpace(item.URL); link != "" {
			links[link] = true
		}
	}
	n := len(links)
	return &n
}
