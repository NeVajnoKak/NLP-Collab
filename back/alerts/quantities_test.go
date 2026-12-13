package alerts

import "testing"

func TestNumericalImpact(t *testing.T) {
	for text, want := range map[string]string{
		"An outage lasted nearly 3 hours.":                "nearly 3 hours",
		"The bank lost $2.5 million in a fraud incident.": "$2.5 million",
		"A data breach affected 175,000 customers.":       "175,000 customers",
		"Over 2 million user records were exposed.":       "Over 2 million user records",
		"The attacker stole 4,250 passwords.":             "4,250 passwords",
		"A ransom demand of $4 million was issued.":       "",
		"No records were exposed.":                        "",
		"It could have lost $2 million.":                  "",
		"The attackers claimed they stole 200 records.":   "",
		"The investigation lasted 12 hours.":              "",
		"A service went offline for 0 minutes.":           "",
		"The company has 100,000 customers.":              "",
	} {
		a := assess(Incident{Description: text})
		if want == "" && len(a.Measurements) != 0 || want != "" && (len(a.Measurements) != 1 || a.Measurements[0].Value != want || a.Level == "Unknown") {
			t.Errorf("%q: %+v", text, a)
		}
	}
}
func TestMultipleMeasurements(t *testing.T) {
	a := assess(Incident{Description: "The outage lasted 5 hours. An attacker stole 10,000 credentials."})
	if len(a.Measurements) != 2 || a.Level != "High" {
		t.Fatal(a)
	}
}
