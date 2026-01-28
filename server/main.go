package main

import (
	"encoding/json"
	"flag"
	"log"
	"net/http"

	"github.com/google/uuid"
)

var addr = flag.String("addr", ":8080", "http service address")

func main() {
	flag.Parse()
	InitRedis()
	hub := NewHub()
	go hub.Run()

	http.HandleFunc("/api/teams", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "Method not allowed", 405)
			return
		}
		var req struct {
			Name string `json:"name"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}

		id := uuid.New().String()
		token := uuid.New().String()

		team := Team{
			ID:        id,
			Name:      req.Name,
			Organizer: token,
		}

		if err := SaveTeam(team); err != nil {
			http.Error(w, err.Error(), 500)
			return
		}

		json.NewEncoder(w).Encode(team)
	})

	http.HandleFunc("/api/teams/", func(w http.ResponseWriter, r *http.Request) {
		// Simple get team info
		id := r.URL.Path[len("/api/teams/"):]
		team, err := GetTeam(id)
		if err != nil {
			http.Error(w, "Team not found", 404)
			return
		}
		// redact organizer token for public view
		safeTeam := *team
		safeTeam.Organizer = ""
		json.NewEncoder(w).Encode(safeTeam)
	})

	http.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		serveWs(hub, w, r)
	})

	log.Printf("Server starting on %s", *addr)
	err := http.ListenAndServe(*addr, nil)
	if err != nil {
		log.Fatal("ListenAndServe: ", err)
	}
}
