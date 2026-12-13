package alerts

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"os"

	"strings"
)

func incidentHash(x Incident) [32]byte {
	return sha256.Sum256([]byte(strings.Join([]string{x.Source, x.Category, x.Industry, x.Title, x.Description}, "\x00")))
}

func Fingerprint(x Incident) string {
	return fmt.Sprintf("%x", incidentHash(x))
}

// Filter before vectorization so discarded sentences cannot supply impact cues.
func predictionText(text string) string {
	var kept []string
	for _, sentence := range splitReport(text) {
		lower := strings.ToLower(sentence)
		if !uncertain.MatchString(lower) && !unverifiedImpact.MatchString(lower) {
			kept = append(kept, sentence)
		}
	}
	return strings.Join(kept, " ")
}

// Use exactly the dashboard rules for weak labels, never previous predictions.
func ExportSeverity(read func(string, any) error) error {
	enc := json.NewEncoder(os.Stdout)
	for _, source := range []string{"cedb", "eurepoc"} {
		var rows []Incident
		if err := read(source+".json", &rows); err != nil {
			return err
		}
		for _, x := range rows {
			a := assess(x)
			text := x.Description
			if a.Level == "Unknown" {
				text = predictionText(text)
			}
			if err := enc.Encode(map[string]any{"source": source, "key": Fingerprint(x), "text": text, "label": a.Level}); err != nil {
				return err
			}
		}
	}
	return nil
}
