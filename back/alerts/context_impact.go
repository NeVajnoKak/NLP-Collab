package alerts

import (
	"regexp"
	"strings"
)

// Dataset-specific context narrows which consequences count as evidence.
// Keep the actual sentence for review, including the original capitalization.
var dataLoss = regexp.MustCompile(`\b(?:leaks|leaked|exfiltrated|stole|steals|dumped|posted online|released online) (?:[\w.,'-]+ ){0,7}(?:data|documents|records|credentials|emails|passwords|phi|pii|files|databases?|source code|personal information|medical information|credit card numbers)\b|\b(?:data|records|files|emails|documents|information) (?:were |was |have been |had been )?(?:accessed and |copied and )?(?:exfiltrated|stolen|leaked online|posted online)\b`)
var intrusion = regexp.MustCompile(`\b(?:unauthori[sz]ed (?:access to|(?:actors?|individuals?|part(?:y|ies)|users?) (?:accessed|obtained access to))|(?:accessed|breached|compromised) by (?:an? )?(?:unauthori[sz]ed|hackers?|attackers?)|(?:hackers?|attackers?|intruders?|threat actors?) (?:accessed|infiltrated|breached|forced their way into|broke into|gained access to) (?:[\w'-]+ ){0,5}(?:networks?|accounts?|servers?|systems?|websites?|portals?|databases?|files)|(?:accounts?|systems?|servers?|networks?) (?:were|was|have been|has been|are|is) (?:breached|hacked|infiltrated))\b`)
var downtime = regexp.MustCompile(`\b(?:(?:taken|forced|knocked|rendered|pushed|driven) (?:temporarily )?(?:offline|inaccessible|unavailable)|(?:websites?|sites?|services?|systems?|networks?|servers?) (?:was|were|became|remain|remained|is|are) (?:temporarily )?(?:down|unreachable|inoperable|disabled|paraly[sz]ed|out of service)|(?:forced|forces) (?:[\w'-]+ ){0,6}to (?:temporarily )?(?:shut down|suspend|halt|close|cancel|take offline)|(?:halted|suspended|suspends|shuts down|shut down|paraly[sz]ed) (?:its |their |the |all )?(?:operations|production|trading|services|it systems|computer systems|website|network)|(?:service|operational|network|system) (?:outages?|interruptions?|disruptions?) (?:lasted|began|affected|occurred|forced))\b`)
var patientCare = regexp.MustCompile(`\b(?:cancel(?:s|led|ed|ling|ing)|suspend(?:s|ed|ing)?|postpone[ds]?) (?:all |several |some |scheduled )?(?:urgent procedures|emergency surgery|emergency operations|cancer treatments|emergency admissions)|\b(?:emergency department|emergency room|trauma center) (?:was |is |had to be )?(?:closed|shut down)\b`)
var healthData = regexp.MustCompile(`\b(?:unauthorized (?:access to|disclosure of)|exposed|stolen|leaked|accessed by hackers) (?:[\w'-]+ ){0,4}(?:patient records|health records|protected health information|medical histories|medical records|patient information|phi)\b`)
var indirect = regexp.MustCompile(`\b(?:attempt(?:s|ed)?|blocked|prevent(?:s|ed|ing)?|avoided|potentially|threats|threatened|seeking to|to gain|tried|unsuccessful|investigating whether|deny|denies|protection against|warnings? about|notice of possible|able to prevent)\b`)

func contextualImpact(x Incident) (level, reason, evidence string) {
	category := strings.ToLower(x.Category)
	exploit, disrupt := false, false
	switch x.Source {
	case "cedb":
		exploit = category == "exploitive" || category == "mixed"
		disrupt = category == "disruptive" || category == "mixed"
	case "eurepoc":
		exploit = strings.Contains(category, "data theft") || strings.Contains(category, "hijacking")
		disrupt = strings.Contains(category, "disruption")
	}
	health := x.Industry == "Health Care and Social Assistance"
	if !health && !exploit && !disrupt {
		return
	}
	for _, sentence := range splitReport(x.Description) {
		s := strings.ToLower(sentence)
		if uncertain.MatchString(s) || unverifiedImpact.MatchString(s) || indirect.MatchString(s) {
			continue
		}
		switch {
		case health && patientCare.MatchString(s):
			return "Critical", "The healthcare report describes interruption of urgent patient care.", sentence
		case health && healthData.MatchString(s):
			level, reason, evidence = "High", "The healthcare report describes unauthorized access to or disclosure of sensitive patient information.", sentence
		case exploit && dataLoss.MatchString(s):
			level, reason, evidence = "High", x.Category+" record with reported theft or disclosure of information.", sentence
		case level == "" && exploit && intrusion.MatchString(s):
			level, reason, evidence = "Medium", x.Category+" record with reported unauthorized access.", sentence
		case level == "" && disrupt && downtime.MatchString(s):
			level, reason, evidence = "Medium", x.Category+" record with reported interruption of operations or availability.", sentence
		}
	}
	return
}
