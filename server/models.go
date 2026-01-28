package main

type Team struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Organizer string `json:"organizer_token"` // simple token to identify organizer
}

type Ticket struct {
	ID          string `json:"id"`
	Column      string `json:"column"` // "good", "improve", "actions"
	Text        string `json:"text"`
	Votes       int    `json:"votes"`
	OwnerID     string `json:"owner_id"`     // to allow editing only by owner
	CreatorName string `json:"creator_name"` // Display name of creator
}

type RetroBoard struct {
	Tickets []Ticket `json:"tickets"`
	Hidden  bool     `json:"hidden"`
}
