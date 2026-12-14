package alerts

import (
	"automatic/back/internal/model"

	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
)

type Incident = model.Incident
type News = model.News

type Handler struct {
	DataDir  string
	Read     func(string, any) error
	Filtered func(*http.Request) []Incident
	Send     func(http.ResponseWriter, any)
}

type Alert struct {
	Incident
	Matches      duplicateInfo `json:"matches"`
	Measurements []Measurement `json:"measurements,omitempty"`
	Estimated    bool          `json:"estimated,omitempty"`
	Level        string        `json:"level"`
	Reason       string        `json:"reason"`
	Evidence     string        `json:"evidence"`
	Summary      string        `json:"summary"`
}

// Ordered by reported impact. Attack names alone do not establish harm.
type impactRule struct {
	level, reason string
	pattern       *regexp.Regexp
}

var uncertain = regexp.MustCompile(`\b(no|never|not|without evidence|denied|unconfirmed|potentially|potential|possibly|possible|could|might|may|would|if|failed to|attempted to|allegedly|claimed|claiming|claims|threatened to)\b|n't\b`)
var sentenceBreak = regexp.MustCompile(`[!?]\s+|\n+|[.]\s+`)

// Keep dates and common abbreviations attached to their surrounding context.
var abbreviation = regexp.MustCompile(`(?i)\b(jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|inc|corp|ltd|mr|mrs|dr|u\.s|[a-z])$`)

func splitReport(text string) []string {
	var parts []string
	start := 0
	for _, end := range sentenceBreak.FindAllStringIndex(text, -1) {
		if text[end[0]] == '.' && abbreviation.MatchString(text[start:end[0]]) {
			continue
		}
		parts = append(parts, strings.TrimSpace(text[start:end[0]+1]))
		start = end[1]
	}
	if start < len(text) || len(parts) == 0 {
		parts = append(parts, text[start:])
	}
	return parts
}
func assess(x Incident) Alert {
	a := Alert{Incident: x, Level: "Unknown", Reason: "No clear impact matched the English rules. Review the source before assigning severity."}
	text := strings.TrimSpace(x.Description)
	if text == "" {
		text = x.Title
	}
	sentences := splitReport(text)
	a.Summary = sentences[0]
	if len([]rune(a.Summary)) > 300 {
		a.Summary = string([]rune(a.Summary)[:300]) + "…"
	}
	best := len(allImpacts)
	for _, s := range sentences {
		lower := strings.ToLower(s)
		if uncertain.MatchString(lower) || unverifiedImpact.MatchString(lower) {
			continue
		}
		for i := 0; i < best; i++ {
			rule := allImpacts[i]
			if rule.pattern.MatchString(lower) {
				best = i
				a.Level, a.Reason, a.Evidence = rule.level, rule.reason, strings.TrimSpace(s)
				break
			}
		}
	}
	if a.Level == "Unknown" {
		if level, reason, evidence := attackEvidence(sentences); level != "" {
			a.Level, a.Reason, a.Evidence = level, reason, evidence
		}
	}
	if a.Level == "Unknown" {
		if level, reason, evidence := contextualImpact(x); level != "" {
			a.Level, a.Reason, a.Evidence = level, reason, evidence
		}
	}
	addMeasurements(&a, sentences)
	return a
}

func (h Handler) regions() map[string]string {
	var countries []struct{ Code, Continent string }
	_ = h.Read("countries.json", &countries)
	result := map[string]string{}
	for _, c := range countries {
		result[c.Code] = c.Continent
	}
	return result
}
func inRegion(x Incident, region string, geo map[string]string) bool {
	if region == "" {
		return true
	}
	for _, code := range x.Countries {
		if geo[code] == region {
			return true
		}
	}
	return false
}

// Cache only ratings. A content change invalidates the entry automatically.
var ratings = struct {
	sync.RWMutex
	values map[[32]byte]string
}{values: make(map[[32]byte]string)}

func rating(x Incident) string {
	key := incidentHash(x)
	ratings.RLock()
	v := ratings.values[key]
	ratings.RUnlock()
	if v != "" {
		return v
	}
	v = assess(x).Level
	ratings.Lock()
	if len(ratings.values) >= 50000 {
		clear(ratings.values)
	}
	ratings.values[key] = v
	ratings.Unlock()
	return v
}
func (h Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	offset, _ := strconv.Atoi(q.Get("offset"))
	offset = max(0, offset)
	counts := map[string]int{}
	items := []Alert{}
	var selected []Alert
	geo := h.regions()
	var estimates map[string]string
	available := h.Read("severity_predictions.json", &estimates) == nil
	var weighted map[string]string
	weightedAvailable := h.Read("severity_weighted.json", &weighted) == nil && weighted != nil
	var specialists map[string]string
	categoryAvailable := weightedAvailable && (q.Get("source") == "" || q.Get("source") == "cedb") && h.Read("severity_category.json", &specialists) == nil && specialists != nil
	var four map[string]string
	fourAvailable := categoryAvailable && h.Read("severity_four.json", &four) == nil && four != nil
	var expanded map[string]string
	expandedAvailable := fourAvailable && h.Read("severity_expanded.json", &expanded) == nil && len(expanded) > 0
	useExpanded := q.Get("model") == "expanded" && expandedAvailable
	useFour := (q.Get("model") == "four" && fourAvailable) || useExpanded
	useCategory := (q.Get("model") == "category" && categoryAvailable) || useFour
	useWeighted := (q.Get("model") == "weighted" || useCategory) && weightedAvailable
	if useWeighted {
		estimates = weighted
		available = true
	}
	if useCategory {
		for key, label := range specialists {
			if _, exists := weighted[key]; exists {
				delete(specialists, key)
				continue
			}
			estimates[key] = label
		}
	}
	if useFour {
		for key, label := range four {
			if _, exists := estimates[key]; exists {
				delete(four, key)
				continue
			}
			estimates[key] = label
		}
	}
	if !available || q.Get("ml") != "1" {
		estimates = nil
	}
	estimated := 0
	for _, x := range h.Filtered(r) {
		if !inRegion(x, q.Get("region"), geo) {
			continue
		}
		severity := rating(x)
		inferred := false
		if severity == "Unknown" && len(estimates) > 0 {
			if suggestion := estimates[Fingerprint(x)]; suggestion == "High" || suggestion == "Medium" {
				severity = suggestion
				inferred = true
			}
		}
		selected = append(selected, Alert{Incident: x, Level: severity, Estimated: inferred})
	}
	if q.Get("uniqueSources") == "1" {
		selected = onePerSource(selected)
	}
	if q.Get("uniqueDescriptions") == "1" {
		selected = onePerDescription(selected)
	}
	level := q.Get("level")
	matching := selected[:0]
	for _, row := range selected {
		// Score the same representatives used to build the review pool.
		if useExpanded && estimates != nil && row.Level == "Unknown" {
			if label := expanded[Fingerprint(row.Incident)]; label == "High" || label == "Medium" {
				row.Level, row.Estimated = label, true
			}
		}
		counts[row.Level]++
		if row.Estimated {
			estimated++
		}
		if level == "" || level == row.Level {
			matching = append(matching, row)
		}
	}
	selected = matching
	stats := compareReports(selected, h.loadSimilarity(q.Get("source")))
	stats.NewsLinks = h.newsLinkCount()
	total := 0
	mode := q.Get("match")
	for _, row := range selected {
		if !row.Matches.include(mode) {
			continue
		}
		if total >= offset && len(items) < 12 {
			item := assess(row.Incident)
			item.Matches = row.Matches
			if row.Estimated {
				severity := row.Level
				item.Level = severity
				item.Estimated = true
				item.Reason = "Both TF-IDF classifiers matched this report to " + severity + " examples labeled by rules. The original rating is Unknown. Review the report before relying on this estimate."
				if useWeighted {
					item.Reason = "A weighted vote using text and incident features supports " + severity + ". The rules returned Unknown. Review the source before relying on this estimate."
				}
				if useCategory && specialists[Fingerprint(item.Incident)] != "" {
					item.Reason = "Three models trained on " + item.Category + " reports suggest " + severity + ". The rules and weighted model returned Unknown. This category estimate needs manual review."
				}
				if useFour && four[Fingerprint(item.Incident)] != "" {
					item.Reason = "The four-class Logistic Regression and Linear SVM models both suggest " + severity + ". Earlier stages returned Unknown. Please review the report."
				}
				if useExpanded && estimates[Fingerprint(item.Incident)] == "" && expanded[Fingerprint(item.Incident)] == severity {
					item.Reason = "The linear SVM and logistic regression both suggest " + severity + " based on report text and incident features. Earlier models returned Unknown. Verify this estimate against the report."

				}
			}
			items = append(items, item)
		}
		total++
	}
	h.Send(w, map[string]any{"items": items, "counts": counts, "available": available, "weightedAvailable": weightedAvailable, "categoryAvailable": categoryAvailable, "fourAvailable": fourAvailable, "expandedAvailable": expandedAvailable, "estimated": estimated, "total": total, "stats": stats})
}
