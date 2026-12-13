package alerts

import (
	"regexp"
	"strings"
)

// Both the attack family and consequence must occur in the same sentence.
// The order expresses severity priority, not the frequency of the family.
type attackImpact struct {
	family *regexp.Regexp
	effect impactRule
}

var ransomFamily = regexp.MustCompile(`\b(?:ransomware|crypto[- ]?locker|crypto[- ]?malware)\b`)
var phishingFamily = regexp.MustCompile(`\b(?:(?:spear[- ]?)?phishing|business email compromise|email fraud|whaling)\b`)
var dumpFamily = regexp.MustCompile(`\b(?:dumps?|dumped|leaks?|leaked|exfiltrated|data breach|data theft)\b`)
var floodFamily = regexp.MustCompile(`\b(?:ddos|dos attack|denial[- ]of[- ]service)\b`)
var defacementFamily = regexp.MustCompile(`\b(?:deface[ds]?|defacement|defacing|vandalized|vandalised)\b`)

var attackEffects = []attackImpact{
	{ransomFamily, impact("Critical", "Ransomware interrupted emergency care or diverted ambulances.", `(?:forced|forcing|forces) (?:[\w'-]+ ){0,5}to divert (?:incoming )?ambulances|(?:emergency care|emergency admissions|emergency services) (?:was |were )?(?:stopped|suspended|halted)|(?:diverts|diverted|diverting) (?:incoming )?ambulances`)},
	{ransomFamily, impact("High", "The ransomware report describes encryption or loss of access to files.", `(?:encrypts|encrypted|encrypting|locked|locks) (?:(?:its|their|the|all|some|critical|several|company's|of|network|computer|important|patient|[\d,]+) ){0,5}(?:network|computers|workstations|files|systems|servers|backups|records|databases|data)|(?:lost access to|locked out of) (?:its |their |the )?(?:files|data|records|systems|servers)`)},
	{dumpFamily, impact("High", "The report describes a release of credentials or private data.", `(?:dumps|dumped|leaks|leaked) (?:[\w.,’'-]+ ){0,9}(?:credentials|usernames|passwords|email addresses|databases?|user data|credit cards?|personal information|private keys|medical records|customer records)|(?:passwords|credentials|account details) (?:were |are |have been )?(?:dumped|published|posted) (?:online|on)`)},
	{phishingFamily, impact("High", "The phishing report describes disclosed records, stolen credentials or a completed fraudulent transfer.", `(?:phi|pii|protected health information|patient records|personal information|credentials|passwords) (?:was |were |had been |have been )?(?:exposed|disclosed|stolen|exfiltrated)|(?:wired|transferred|sent) (?:over |nearly |approximately )?[$£€][\d,.]+(?: million)? to (?:an? )?(?:fraudulent|scammer|criminal|attacker)|(?:handed over|disclosed|divulged) (?:their |his |her )?(?:login )?(?:passwords?|credentials)`)},
	{phishingFamily, impact("Medium", "The phishing report describes access to an account or mailbox.", `(?:gained|obtained|gain|gains) access to (?:[\w’'-]+ ){0,6}(?:accounts?|mailbox(?:es)?|inbox)|(?:accounts?|mailbox(?:es)?|inbox) (?:was |were |had been |have been |is |are )?(?:accessed|hijacked|compromised|taken over)|(?:compromised|accessed) (?:[\w’'-]+ ){0,5}(?:email accounts?|mailboxes)`)},
	{floodFamily, impact("Medium", "The denial-of-service report describes disrupted availability.", `(?:brought|taken|pulled|went|goes|brings|bringing|taking|knocked) (?:temporarily )?down|(?:knocks?|knocked|forcing|forced|taking|took|takes|rendering|rendered|leaving|left|making|made|became|remained|was|were|is|are) (?:[\w’'-]+ ){0,6}(?:inaccessible|unreachable|unavailable|offline)|(?:caused|causing|resulting in|led to|experienced) (?:[\w'-]+ ){0,4}(?:outages?|downtime|service interruptions?|connectivity issues)|(?:site|website|servers?) (?:was |were |is |are )?down for`)},
	{ransomFamily, impact("Medium", "Ransomware interrupted operations or forced a shutdown.", `(?:shutting down|shuts down|shut down|shutting off|disabled|halted|paralyzed|crippled) (?:[\w'-]+ ){0,4}(?:operations|production|computers?|systems?|servers?|network|services)|(?:programming|production|work|operations|services|classes) (?:were |was |is |are )?(?:suspended|stopped|interrupted|cancelled|canceled|halted)|(?:forced|forcing|forces) (?:[\w'-]+ ){0,5}to (?:temporarily )?(?:close|suspend operations|cancel classes|halt production)`)},
	{defacementFamily, impact("Medium", "The report describes a website or page that was visibly altered.", `(?:was|were|is|are|has been|have been|got) (?:hacked and |temporarily |also )?defaced|(?:home ?page|web ?site|web ?page|domain) (?:was |is )?(?:replaced|vandalized|vandalised)|(?:defaced|defaces|deface) (?:[\w’'-]+ ){0,6}(?:webpages?|home ?pages?|domains?|web ?sites?)`)},
	{phishingFamily, impact("Low", "The report describes phishing messages stopped before delivery.", `(?:blocked|quarantined|intercepted|filtered out) (?:all |the |these |incoming )?(?:phishing )?(?:emails|messages) before (?:delivery|they reached)`)},
}

var speculativeAttack = regexp.MustCompile(`\b(?:attempt(?:ing|ed)?|allegation|threatening|would have|could have|aims? to|designed to|intends? to|denies|denying|prevented|preventing|avoided|falsely|whether|simulation|intended|capable of|seeks? to|trying|will|can)\b`)

func attackEvidence(sentences []string) (string, string, string) {
	best := len(attackEffects)
	evidence := ""
	for _, sentence := range sentences {
		s := strings.ToLower(sentence)
		if uncertain.MatchString(s) || unverifiedImpact.MatchString(s) || speculativeAttack.MatchString(s) {
			continue
		}
		for i := 0; i < best; i++ {
			rule := attackEffects[i]
			if rule.family.MatchString(s) && rule.effect.pattern.MatchString(s) {
				best = i
				evidence = sentence
				break
			}
		}
	}
	if best == len(attackEffects) {
		return "", "", ""
	}
	effect := attackEffects[best].effect
	return effect.level, effect.reason, evidence
}
