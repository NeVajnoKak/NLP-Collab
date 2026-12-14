package alerts

import "testing"

func TestAttackEvidence(t *testing.T) {
	for text, want := range map[string]string{
		"A ransomware attack forced staff to divert ambulances.":                         "Critical",
		"Ransomware encrypts some files on campus.":                                      "High",
		"An intruder dumps 3,594 usernames and hashed passwords.":                        "High",
		"Phishing emails led to a breach where PII was exposed.":                         "High",
		"Phishing gave an attacker who gained access to a mailbox control over mail.":    "Medium",
		"The site was brought down by DDoS.":                                             "Medium",
		"Ransomware hit the utility, shutting down the control computer.":                "Medium",
		"The portal is defaced by vandals.":                                              "Medium",
		"The gateway blocked phishing emails before delivery.":                           "Low",
		"The company was hit by ransomware.":                                             "Unknown",
		"The actor claims to have taken down the site in a DDoS attack.":                 "Unknown",
		"The portal was never defaced.":                                                  "Unknown",
		"The ransomware gang listed a victim on its leak site.":                          "Unknown",
		"Ransomware can lock files.":                                                     "Unknown",
		"The school reported phishing. A mailbox was accessed.":                          "Unknown",
		"They blocked phishing emails before delivery. An intruder dumps 123 passwords.": "High",
	} {
		level, _, evidence := attackEvidence(splitReport(text))
		if level == "" {
			level = "Unknown"
		}
		if level != want || level != "Unknown" && evidence == "" {
			t.Errorf("%q: got %s want %s", text, level, want)
		}
	}
}

func TestAttackIntegration(t *testing.T) {
	a := assess(Incident{Description: "The website was brought down by DDoS."})
	if a.Level != "Medium" || a.Evidence == "" {
		t.Fatal(a)
	}
}
