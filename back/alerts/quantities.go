package alerts

import (
	"regexp"
	"strings"
)

// Capture the original wording, including currency, units and approximations.
// A quantity without an explicit consequence is not evidence of severity.
type Measurement struct {
	Kind     string `json:"kind"`
	Value    string `json:"value"`
	Sentence string `json:"sentence"`
}

const qualifier = `(?:(?:about|roughly|around|over|nearly|approximately|more than|at least|almost) )?`
const number = `(?:[1-9][0-9]{0,2}(?:,[0-9]{3})+|[1-9][0-9]*)(?:\.[0-9]+)?\+?`
const quantity = qualifier + number + `(?: (?:thousand|million|billion)|[kmb])?`
const records = `(` + quantity + ` (?:customer |user |patient |personal |medical |employee |financial )?(?:records|accounts|passwords|credentials|email addresses|files|credit card numbers))`
const money = `(` + qualifier + `(?:us\$|[$£€]|usd |eur |gbp )` + number + `(?: (?:thousand|million|billion)|[kmb])?)`
const duration = `(` + qualifier + number + ` (?:minutes?|hours?|days?))`
const disclosure = `(?:stolen|leaked|exposed|exfiltrated|published online|dumped)`

var measures = []struct {
	kind, level, reason string
	pattern             *regexp.Regexp
}{
	{"Exposed data", "High", "The report quantifies data theft or exposure.", regexp.MustCompile(`(?i)\b(?:(?:stole|leaked|exposed|exfiltrated|dumped|exposing|leaking) ` + records + `|` + records + ` (?:were |have been |had been |are )` + disclosure + `)\b`)},
	{"Financial loss", "High", "The report quantifies a financial loss or theft.", regexp.MustCompile(`(?i)\b(?:lost|stole|theft of|loss of|losses of|was defrauded of) ` + money + `\b`)},
	{"Service interruption", "Medium", "The report gives the duration of a service interruption.", regexp.MustCompile(`(?i)\b(?:outage lasted|downtime lasted|down for|inaccessible for|unavailable for|offline for|out of service for|services were suspended for|disruption lasted) ` + duration + `\b`)},
	{"People affected", "Medium", "The report quantifies people affected by a data breach.", regexp.MustCompile(`(?i)\bdata breach (?:that )?(?:affected|affecting|impacted|impacting) (` + quantity + ` (?:people|individuals|patients|users|customers|employees))\b`)},
}

var nonActual = regexp.MustCompile(`\b(?:projected|expected|forecast|hypothetical|averted|prevented|avoided|denies|disputed|simulated|risk|attempt|attempting|would|will|can|could|whether|to lose|to steal|at stake|ransom demand|demanded|seeking|up to)\b`)
var hasDigit = regexp.MustCompile(`[0-9]`)

func addMeasurements(a *Alert, sentences []string) {
	seen := map[string]bool{}
	for _, sentence := range sentences {
		if !hasDigit.MatchString(sentence) {
			continue
		}
		lower := strings.ToLower(sentence)
		if uncertain.MatchString(lower) || unverifiedImpact.MatchString(lower) || nonActual.MatchString(lower) {
			continue
		}
		for _, rule := range measures {
			for _, match := range rule.pattern.FindAllStringSubmatch(sentence, -1) {
				value := strings.Join(match[1:], "")
				if seen[rule.kind+value] {
					continue
				}
				seen[rule.kind+value] = true
				a.Measurements = append(a.Measurements, Measurement{rule.kind, value, sentence})
				if a.Level == "Unknown" || a.Level == "Low" || a.Level == "Medium" && rule.level == "High" {
					a.Level, a.Reason, a.Evidence = rule.level, rule.reason, sentence
				}
			}
		}
	}
}
