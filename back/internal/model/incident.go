package model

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
