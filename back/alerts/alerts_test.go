package alerts

import "testing"

func TestPredictionText(t *testing.T) {
	for text, want := range map[string]string{
		"Hackers stole customer information. Losses may be significant.": "Hackers stole customer information.",
		"No files were leaked. The site went offline.":                   "The site went offline.",
		"Files were reportedly stolen. Data might be exposed.":           "",
		"The firm denied on Oct. 7 that data was leaked.":                "",
	} {
		if got := predictionText(text); got != want {
			t.Errorf("%q: got %q, want %q", text, got, want)
		}
	}
}

func TestImpact(t *testing.T) {
	for text, want := range map[string]string{
		"The hospital diverted ambulances.":                  "Critical",
		"An outage disrupted service. Records were exposed.": "High",
		"The site went offline.":                             "Medium",
		"The attack was blocked.":                            "Low",
		"No data was exposed.":                               "Unknown",
		"Files may have been encrypted.":                     "Unknown",
		"A ransomware report.":                               "Unknown",
	} {
		a := assess(Incident{Description: text})
		if a.Level != want || a.Reason == "" || want != "Unknown" && a.Evidence == "" {
			t.Errorf("%s: %+v", text, a)
		}
	}
}
func TestAlertRegion(t *testing.T) {
	record := Incident{Countries: []string{"USA"}}
	geo := map[string]string{"USA": "North America"}
	if !inRegion(record, "North America", geo) || inRegion(record, "Asia", geo) {
		t.Fatal("unexpected region match")
	}
}

func TestAdditionalImpact(t *testing.T) {
	if got := assess(Incident{Description: "The attack prevented the school from delivering remote learning."}); got.Level != "Medium" {
		t.Errorf("service interruption: %s", got.Level)
	}
	for text, want := range map[string]string{
		"The hospital diverted emergency patients to other hospitals.":            "Critical",
		"An attacker encrypts network data.":                                      "High",
		"The gang stole $5 million in cryptocurrency.":                            "High",
		"The clinic files a notice of data breach. Patient records were exposed.": "High",
		"The attackers deface the council website.":                               "Medium",
		"The company discloses a data breach.":                                    "Medium",
		"The firm discovered unauthorized access.":                                "Medium",
		"Email accounts were compromised.":                                        "Medium",
		"Services were temporarily inaccessible.":                                 "Medium",
		"The bank thwarted a phishing attack.":                                    "Low",
		"The group was listed on a ransomware leak site.":                         "Unknown",
		"They threatened to deface the city website.":                             "Unknown",
		"No data breach occurred.":                                                "Unknown",
		"The attack may have caused a service outage.":                            "Unknown",
		"The company sells data breach insurance.":                                "Unknown",
	} {
		if got := assess(Incident{Description: text}); got.Level != want {
			t.Errorf("%s: got %s, want %s", text, got.Level, want)
		}
	}
}

func TestContextEvidence(t *testing.T) {
	for _, tc := range []struct{ source, category, industry, text, want string }{
		{"cedb", "Disruptive", "", "The network was taken offline.", "Medium"},
		{"cedb", "Exploitive", "", "The network was taken offline.", "Unknown"},
		{"cedb", "Exploitive", "", "A hacker leaks a trove of internal documents.", "High"},
		{"cedb", "Mixed", "", "The site was taken offline. They exfiltrated 18GB of files.", "High"},
		{"cedb", "Exploitive", "", "The company prevented unauthorized access to accounts.", "Unknown"},
		{"cedb", "Mixed", "Health Care and Social Assistance", "A ransomware incident was reported.", "Unknown"},
		{"cedb", "Disruptive", "Health Care and Social Assistance", "The emergency room was closed.", "Critical"},
		{"cedb", "Disruptive", "", "The emergency room was closed.", "Unknown"},
		{"cedb", "Exploitive", "Health Care and Social Assistance", "The hospital discovered unauthorized access to medical records.", "Medium"},
		{"eurepoc", "Data theft;Disruption", "", "A network was taken offline.", "Medium"},
		{"eurepoc", "Data theft", "", "A network was taken offline.", "Unknown"},
		{"cedb", "Mixed", "", "The network might be taken offline.", "Unknown"},
	} {
		x := Incident{Source: tc.source, Category: tc.category, Industry: tc.industry, Description: tc.text}
		a := assess(x)
		if a.Level != tc.want || rating(x) != tc.want || a.Level != "Unknown" && a.Evidence == "" {
			t.Errorf("%+v: %+v", tc, a)
		}
	}
}
