package main

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/csv"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Incident struct {
	ID           string   `json:"id"`
	Source       string   `json:"source"`
	Date         string   `json:"date"`
	Title        string   `json:"title"`
	Description  string   `json:"description"`
	Countries    []string `json:"countries"`
	Actor        string   `json:"actor"`
	Organization string   `json:"organization"`
	Industry     string   `json:"industry"`
	Category     string   `json:"category"`
	URL          string   `json:"url"`
}
type News struct {
	Title            string `json:"title"`
	URL              string `json:"url"`
	Date             string `json:"date"`
	PublisherCountry string `json:"publisherCountry"`
	Domain           string `json:"domain"`
}
type Source struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Role    string `json:"role"`
	URL     string `json:"url"`
	Status  string `json:"status"`
	Count   int    `json:"count"`
	Detail  string `json:"detail"`
	Updated string `json:"updated"`
}
type Count struct {
	Name  string `json:"name"`
	Count int    `json:"count"`
}
type Country struct {
	Name      string `json:"name"`
	Code      string `json:"code"`
	Continent string `json:"continent"`
}
type Node struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Kind  string `json:"kind"`
}
type Edge struct {
	From     string `json:"from"`
	To       string `json:"to"`
	Relation string `json:"relation"`
}

var dataDir = "data"
var analysisSlots = make(chan struct{}, 1)
var runMu sync.Mutex
var running bool
var jobMessage string
var catalog = []Source{{ID: "cedb", Name: "Cyber Events Database", Role: "Incident history / classification", URL: "https://cybereventsdatabase.org/"}, {ID: "eurepoc", Name: "EuRepoC", Role: "Incident history / geography", URL: "https://zenodo.org/records/14965395"}, {ID: "annoctr", Name: "AnnoCTR", Role: "NER / entity linking", URL: "https://github.com/boschresearch/anno-ctr-lrec-coling-2024"}, {ID: "smah", Name: "SMAH-CTI", Role: "Relevance / NER / ATT&CK", URL: "https://github.com/davidmohaisen/SMAH-CTI"}, {ID: "ctinexus", Name: "CTINexus", Role: "Relation extraction benchmark", URL: "https://ctinexus.github.io/"}, {ID: "cyberner", Name: "CyberNER", Role: "NER benchmark", URL: "https://github.com/ChammakhYasir/CyberNER"}, {ID: "mitre", Name: "MITRE ATT&CK", Role: "Reference knowledge graph", URL: "https://github.com/mitre-attack/attack-stix-data"}, {ID: "gdelt", Name: "GDELT", Role: "News discovery (not confirmed incidents)", URL: "https://www.gdeltproject.org/"}}

func read(name string, dst any) error {
	b, e := os.ReadFile(filepath.Join(dataDir, name))
	if e != nil {
		return e
	}
	return json.Unmarshal(b, dst)
}
func send(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}
func counts(m map[string]int) []Count {
	out := []Count{}
	for k, v := range m {
		out = append(out, Count{k, v})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Count == out[j].Count {
			return out[i].Name < out[j].Name
		}
		return out[i].Count > out[j].Count
	})
	return out
}
func filtered(r *http.Request) []Incident {
	q := r.URL.Query()
	source := q.Get("source")
	if source == "" {
		source = "cedb"
	}
	if source != "cedb" && source != "eurepoc" {
		return []Incident{}
	}
	rows := []Incident{}
	_ = read(source+".json", &rows)
	out := []Incident{}
	country := q.Get("country")
	search := strings.ToLower(q.Get("q"))
	for _, x := range rows {
		if from := q.Get("from"); from != "" && (x.Date == "" || x.Date < from) {
			continue
		}
		if to := q.Get("to"); to != "" && (x.Date == "" || x.Date > to) {
			continue
		}
		if c := q.Get("category"); c != "" && c != x.Category {
			continue
		}
		if country != "" && !contains(x.Countries, country) {
			continue
		}
		if search != "" && !strings.Contains(strings.ToLower(strings.Join([]string{x.Title, x.Description, x.Actor, x.Organization, x.Industry, x.Category}, " ")), search) {
			continue
		}
		out = append(out, x)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Date == out[j].Date {
			return out[i].ID < out[j].ID
		}
		return out[i].Date > out[j].Date
	})
	return out
}
func contains(a []string, k string) bool {
	for _, v := range a {
		if v == k {
			return true
		}
	}
	return false
}
func summary(w http.ResponseWriter, r *http.Request) {
	rows := filtered(r)
	countries, types, industries, actors, months := map[string]int{}, map[string]int{}, map[string]int{}, map[string]int{}, map[string]int{}
	mapped := 0
	for _, x := range rows {
		if len(x.Countries) > 0 {
			mapped++
		}
		seen := map[string]bool{}
		for _, c := range x.Countries {
			if !seen[c] {
				countries[c]++
				seen[c] = true
			}
		}
		for _, kv := range []struct {
			k string
			m map[string]int
		}{{x.Category, types}, {x.Industry, industries}, {x.Actor, actors}} {
			if kv.k != "" {
				kv.m[kv.k]++
			}
		}
		if len(x.Date) >= 7 {
			months[x.Date[:7]]++
		}
	}
	timeline := counts(months)
	sort.Slice(timeline, func(i, j int) bool { return timeline[i].Name < timeline[j].Name })
	send(w, map[string]any{"total": len(rows), "mapped": mapped, "countries": counts(countries), "categories": counts(types), "industries": counts(industries), "actors": counts(actors), "timeline": timeline})
}
func incidents(w http.ResponseWriter, r *http.Request) {
	rows := filtered(r)
	if r.URL.Query().Get("format") == "csv" {
		w.Header().Set("Content-Type", "text/csv")
		w.Header().Set("Content-Disposition", "attachment; filename=incidents.csv")
		c := csv.NewWriter(w)
		c.Write([]string{"id", "source", "date", "title", "countries", "category", "actor", "organization", "industry", "url"})
		for _, x := range rows {
			rec := []string{x.ID, x.Source, x.Date, x.Title, strings.Join(x.Countries, ";"), x.Category, x.Actor, x.Organization, x.Industry, x.URL}
			for i, v := range rec {
				if strings.HasPrefix(v, "=") || strings.HasPrefix(v, "+") || strings.HasPrefix(v, "-") || strings.HasPrefix(v, "@") || strings.HasPrefix(v, "\t") || strings.HasPrefix(v, "\r") {
					rec[i] = "'" + v
				}
			}
			c.Write(rec)
		}
		c.Flush()
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit < 1 || limit > 200 {
		limit = 30
	}
	offset, _ := strconv.Atoi(r.URL.Query().Get("offset"))
	if offset < 0 {
		offset = 0
	}
	if offset > len(rows) {
		offset = len(rows)
	}
	end := offset + limit
	if end > len(rows) {
		end = len(rows)
	}
	send(w, map[string]any{"total": len(rows), "items": rows[offset:end]})
}
func sources(w http.ResponseWriter, r *http.Request) {
	state := map[string]Source{}
	_ = read("sources.json", &state)
	out := append([]Source{}, catalog...)
	for i, s := range out {
		out[i].Status = "Not imported"
		if v, ok := state[s.ID]; ok {
			out[i].Status = v.Status
			out[i].Count = v.Count
			out[i].Detail = v.Detail
			out[i].Updated = v.Updated
		}
	}
	runMu.Lock()
	defer runMu.Unlock()
	send(w, map[string]any{"items": out, "running": running, "message": jobMessage, "syncEnabled": syncEnabled()})
}
func graph(w http.ResponseWriter, r *http.Request) {
	rows := filtered(r)
	nodes := []Node{}
	edges := []Edge{}
	seen := map[string]bool{}
	add := func(id, label, kind string) {
		if !seen[id] {
			nodes = append(nodes, Node{id, label, kind})
			seen[id] = true
		}
	}
	wanted := r.URL.Query().Get("id")
	for _, x := range rows {
		if wanted != "" && x.ID != wanted {
			continue
		}
		id := x.Source + ":" + x.ID
		add(id, x.Title, "incident")
		for _, pair := range []struct{ k, v, rel string }{{"actor", x.Actor, "reported actor"}, {"organization", x.Organization, "reported target"}, {"category", x.Category, "classified as"}, {"industry", x.Industry, "affects sector"}} {
			if pair.v != "" {
				key := pair.k + ":" + pair.v
				add(key, pair.v, pair.k)
				edges = append(edges, Edge{id, key, pair.rel})
			}
		}
		countrySeen := map[string]bool{}
		for _, c := range x.Countries {
			if countrySeen[c] {
				continue
			}
			countrySeen[c] = true
			key := "country:" + c
			add(key, c, "country")
			edges = append(edges, Edge{id, key, "reported affected country"})
		}
		if wanted != "" || len(nodes) >= 35 {
			break
		}
	}
	send(w, map[string]any{"nodes": nodes, "edges": edges, "method": "Structured incident records; not NLP predictions"})
}

// Local imports are supported; stateless deployments explicitly disable them.
func syncEnabled() bool {
	return !strings.EqualFold(strings.TrimSpace(os.Getenv("CTI_ENABLE_SYNC")), "false") && os.Getenv("CTI_ADMIN_TOKEN") != ""
}

// Only exact configured HTTP(S) origins are allowed, never a wildcard.
func corsHandler(next http.Handler, configured string) http.Handler {
	allowed := map[string]bool{}
	for _, raw := range strings.Split(configured, ",") {
		raw = strings.TrimRight(strings.TrimSpace(raw), "/")
		u, err := url.Parse(raw)
		if err == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Host != "" && u.User == nil && u.Path == "" && u.RawQuery == "" && u.Fragment == "" {
			allowed[raw] = true
		}
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Origin")
		o := r.Header.Get("Origin")
		if o != "" {
			if !allowed[o] {
				http.Error(w, "Origin not allowed", http.StatusForbidden)
				return
			}
			w.Header().Set("Access-Control-Allow-Origin", o)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	if d := os.Getenv("CTI_DATA_DIR"); d != "" {
		dataDir = d
	}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		send(w, map[string]string{"status": "ok", "service": "cti"})
	})
	mux.HandleFunc("GET /api/summary", summary)
	mux.HandleFunc("GET /api/incidents", incidents)
	mux.HandleFunc("GET /api/sources", sources)
	mux.HandleFunc("GET /api/graph", graph)
	mux.HandleFunc("GET /api/news", func(w http.ResponseWriter, r *http.Request) { a := []News{}; _ = read("news.json", &a); send(w, a) })
	mux.HandleFunc("GET /api/metrics", func(w http.ResponseWriter, r *http.Request) {
		a := map[string]any{"status": "not trained"}
		_ = read("metrics.json", &a)
		ner := map[string]any{}
		if read("ner_metrics.json", &ner) == nil {
			results, _ := a["results"].([]any)
			extra, _ := ner["results"].([]any)
			a["results"] = append(results, extra...)
			a["status"] = "evaluated"
			if a["task"] == nil {
				a["task"] = ner["task"]
			}
		}
		send(w, a)
	})
	mux.HandleFunc("GET /api/attack", func(w http.ResponseWriter, r *http.Request) {
		a := []map[string]any{}
		_ = read("attack.json", &a)
		send(w, a)
	})
	mux.HandleFunc("POST /api/analyze", func(w http.ResponseWriter, r *http.Request) {
		select {
		case analysisSlots <- struct{}{}:
			defer func() { <-analysisSlots }()
		default:
			http.Error(w, "Analysis already running", 429)
			return
		}
		var input struct {
			Text string `json:"text"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 70000)).Decode(&input) != nil || len(strings.TrimSpace(input.Text)) == 0 || len(input.Text) > 16000 {
			http.Error(w, "Provide 1–16000 bytes of text", 400)
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		py := os.Getenv("CTI_PYTHON")
		if py == "" {
			py = "python3"
		}
		cmd := exec.CommandContext(ctx, py, "ml/analyze.py")
		cmd.Env = append(os.Environ(), "CTI_DATA_DIR="+dataDir)
		b, _ := json.Marshal(input)
		cmd.Stdin = bytes.NewReader(b)
		out, err := cmd.Output()
		if err != nil {
			if exitErr, ok := err.(*exec.ExitError); ok {
				log.Printf("analysis: %v; python stderr: %.2000s", err, exitErr.Stderr)
			} else {
				log.Printf("analysis: %v", err)
			}
			http.Error(w, "Local analysis failed; check Python dependencies and model files", 500)
			return
		}
		if !json.Valid(out) {
			http.Error(w, "Invalid model output", 500)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(out)
	})
	mux.HandleFunc("POST /api/sync", func(w http.ResponseWriter, r *http.Request) {
		if strings.EqualFold(strings.TrimSpace(os.Getenv("CTI_ENABLE_SYNC")), "false") {
			http.Error(w, "Data synchronization is disabled in this deployment", http.StatusForbidden)
			return
		}
		key := os.Getenv("CTI_ADMIN_TOKEN")
		if key == "" || subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")), []byte("Bearer "+key)) != 1 {
			http.Error(w, "Sync requires CTI_ADMIN_TOKEN", 401)
			return
		}
		id := r.URL.Query().Get("source")
		valid := id == "all"
		for _, s := range catalog {
			valid = valid || s.ID == id
		}
		if !valid {
			http.Error(w, "Unknown source", 400)
			return
		}
		runMu.Lock()
		if running {
			runMu.Unlock()
			http.Error(w, "Import already running", 409)
			return
		}
		running = true
		jobMessage = "Import started: " + id
		runMu.Unlock()
		go func() {
			py := os.Getenv("CTI_PYTHON")
			if py == "" {
				py = "python3"
			}
			cmd := exec.Command(py, "sync.py", id)
			cmd.Env = append(os.Environ(), "CTI_DATA_DIR="+dataDir)
			cmd.Stdout = os.Stdout
			cmd.Stderr = os.Stderr
			e := cmd.Run()
			runMu.Lock()
			defer runMu.Unlock()
			running = false
			jobMessage = "Import finished; inspect source statuses"
			if e != nil {
				jobMessage = fmt.Sprintf("Import ended: %v; inspect source statuses", e)
			}
		}()
		w.WriteHeader(202)
		send(w, map[string]bool{"accepted": true})
	})
	origin := os.Getenv("CTI_FRONTEND_ORIGIN")
	if origin == "" {
		origin = "http://localhost:3000,http://127.0.0.1:3000"
	}
	h := corsHandler(mux, origin)
	port := os.Getenv("PORT")
	if port == "" {
		port = "8000"
	}
	addr := os.Getenv("CTI_BIND")
	if addr == "" {
		addr = "127.0.0.1"
	}
	log.Fatal((&http.Server{Addr: addr + ":" + port, Handler: h, ReadHeaderTimeout: 5 * time.Second, WriteTimeout: 30 * time.Second}).ListenAndServe())
}
