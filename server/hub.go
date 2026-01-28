package main

import (
	"encoding/json"
	"hash/crc32"
	"log"
	"math/rand"
	"net/http"
	"time"

	"github.com/gorilla/websocket"
)

func redactText(text string, ticketID string) string {
	if text == "" {
		return ""
	}
	// Deterministic redaction based on ticket ID and index
	b := []byte(text)
	chars := "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

	for i, char := range b {
		if char == ' ' || char == '\n' || char == '\t' {
			continue
		}
		// Create a seed from ticketID and index
		seed := int(crc32.ChecksumIEEE([]byte(ticketID + string(rune(i)))))
		// Use the seed to pick a character
		idx := seed % len(chars)
		b[i] = chars[idx]
	}
	return string(b)
}

func init() {
	rand.Seed(time.Now().UnixNano())
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true // Allow all origins for now
	},
}

// Client is a middleman between the websocket connection and the hub.
type Client struct {
	hub         *Hub
	conn        *websocket.Conn
	send        chan []byte
	teamID      string
	userID      string
	userName    string
	isOrganizer bool
}

type Hub struct {
	// Registered clients by team.
	teams map[string]map[*Client]bool

	// Inbound messages from the clients.
	broadcast chan Message

	// Register requests from the clients.
	register chan *Client

	// Unregister requests from clients.
	unregister chan *Client
}

type Message struct {
	TeamID  string          `json:"team_id"`
	Type    string          `json:"type"` // "TICKET_ADD", "TICKET_MOVE", "VOTE", "HIDE", "UNHIDE", "INIT"
	Payload json.RawMessage `json:"payload"`
}

func NewHub() *Hub {
	return &Hub{
		broadcast:  make(chan Message),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		teams:      make(map[string]map[*Client]bool),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case client := <-h.register:
			if h.teams[client.teamID] == nil {
				h.teams[client.teamID] = make(map[*Client]bool)
			}
			h.teams[client.teamID][client] = true

			// Send initial state
			tickets, _ := GetTickets(client.teamID)
			hidden, _ := GetBoardState(client.teamID)

			// Redact tickets if hidden and not owner
			if hidden {
				for i, t := range tickets {
					if t.OwnerID != client.userID {
						tickets[i].Text = redactText(t.Text, t.ID)
					}
				}
			}

			msg, _ := json.Marshal(map[string]interface{}{
				"type":         "INIT",
				"payload":      tickets,
				"hidden":       hidden,
				"is_organizer": client.isOrganizer,
			})
			client.send <- msg

		case client := <-h.unregister:
			if clients, ok := h.teams[client.teamID]; ok {
				if _, ok := clients[client]; ok {
					delete(clients, client)
					close(client.send)
					if len(clients) == 0 {
						delete(h.teams, client.teamID)
					}
				}
			}
		case message := <-h.broadcast:
			clients := h.teams[message.TeamID]
			hidden, _ := GetBoardState(message.TeamID)

			for client := range clients {
				// Determine what to send
				validMsg := message

				if hidden && (message.Type == "TICKET_ADD" || message.Type == "TICKET_UPDATE") {
					var t Ticket
					json.Unmarshal(message.Payload, &t)
					if t.OwnerID != client.userID {
						t.Text = redactText(t.Text, t.ID)
						redactedPayload, _ := json.Marshal(t)
						validMsg = Message{
							TeamID:  message.TeamID,
							Type:    message.Type,
							Payload: redactedPayload,
						}
					}
				}

				bytes, _ := json.Marshal(validMsg)
				select {
				case client.send <- bytes:
				default:
					close(client.send)
					delete(clients, client)
				}
			}
		}
	}
}

func (c *Client) readPump() {
	defer func() {
		c.hub.unregister <- c
		c.conn.Close()
	}()
	for {
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("error: %v", err)
			}
			break
		}

		var msg Message
		if err := json.Unmarshal(message, &msg); err == nil {
			msg.TeamID = c.teamID // Force teamID from client

			// Handle persistence
			if msg.Type == "TICKET_ADD" || msg.Type == "TICKET_UPDATE" {
				var ticket Ticket
				json.Unmarshal(msg.Payload, &ticket)
				// Ensure owner ID is set/verified server side if needed
				// For now trust client or override
				if ticket.OwnerID == "" {
					ticket.OwnerID = c.userID
				}
				// Set creator name from session
				if ticket.CreatorName == "" || ticket.OwnerID == c.userID {
					ticket.CreatorName = c.userName
				}

				SaveTicket(c.teamID, ticket)
				// Re-marshal to include server-side fixes if any
				newPayload, _ := json.Marshal(ticket)
				msg.Payload = newPayload

			} else if msg.Type == "TICKET_DELETE" {
				var payload struct {
					ID string `json:"id"`
				}
				json.Unmarshal(msg.Payload, &payload)
				DeleteTicket(c.teamID, payload.ID)
			} else if msg.Type == "HIDE" {
				if c.isOrganizer {
					SaveBoardState(c.teamID, true)
				}
				// When hiding, we might want to re-broadcast all tickets redacted?
				// Or client just hides locally, but for security, re-init is better.
				// Let's rely on client to hide, but new updates will be redacted.
			} else if msg.Type == "UNHIDE" {
				if c.isOrganizer {
					SaveBoardState(c.teamID, false)
				}
				// When unhiding, MUST broadcast all tickets real content.
				// So let's actually send a special "RELOAD" or "INIT" for everyone.
				// But simplified:
			}

			// If UNHIDE, we need to send full tickets to everyone.
			// If HIDE, we notify clients.

			c.hub.broadcast <- msg

			if msg.Type == "UNHIDE" {
				// Send fresh INIT to everyone
				tickets, _ := GetTickets(c.teamID)
				initMsg := Message{
					TeamID: c.teamID,
					Type:   "INIT",
				}
				// We'll let the loop handle broadcasting INIT specifically?
				// No, the loop logic handles redaction.
				initPayload, _ := json.Marshal(tickets)
				initMsg.Payload = initPayload
				c.hub.broadcast <- initMsg
			}
		}
	}
}

func (c *Client) writePump() {
	defer func() {
		c.conn.Close()
	}()
	for {
		select {
		case message, ok := <-c.send:
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			w.Write(message)

			if err := w.Close(); err != nil {
				return
			}
		}
	}
}

func serveWs(hub *Hub, w http.ResponseWriter, r *http.Request) {
	teamID := r.URL.Query().Get("team_id")
	if teamID == "" {
		http.Error(w, "Team ID required", 400)
		return
	}

	userID := r.URL.Query().Get("user_id")
	if userID == "" {
		userID = "anon" // or error
	}
	userName := r.URL.Query().Get("user_name")
	if userName == "" {
		userName = "Anonymous"
	}
	organizerToken := r.URL.Query().Get("organizer_token")
	isOrganizer := false

	// Validate organizer
	team, err := GetTeam(teamID)
	if err == nil && team.Organizer == organizerToken && organizerToken != "" {
		isOrganizer = true
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println(err)
		return
	}
	client := &Client{
		hub:         hub,
		conn:        conn,
		send:        make(chan []byte, 256),
		teamID:      teamID,
		userID:      userID,
		userName:    userName,
		isOrganizer: isOrganizer,
	}
	client.hub.register <- client

	go client.writePump()
	go client.readPump()
}
