package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"

	"github.com/redis/go-redis/v9"
)

var rdb *redis.Client
var ctx = context.Background()

func InitRedis() {
	rdb = redis.NewClient(&redis.Options{
		Addr: "localhost:6379",
	})

	_, err := rdb.Ping(ctx).Result()
	if err != nil {
		log.Fatalf("Could not connect to Redis: %v", err)
	}
	fmt.Println("Connected to Redis")
}

func SaveTeam(team Team) error {
	data, err := json.Marshal(team)
	if err != nil {
		return err
	}
	return rdb.Set(ctx, "team:"+team.ID, data, 0).Err()
}

func GetTeam(id string) (*Team, error) {
	val, err := rdb.Get(ctx, "team:"+id).Result()
	if err != nil {
		return nil, err
	}
	var team Team
	err = json.Unmarshal([]byte(val), &team)
	return &team, err
}

func SaveTicket(teamID string, ticket Ticket) error {
	data, err := json.Marshal(ticket)
	if err != nil {
		return err
	}
	return rdb.HSet(ctx, "team:"+teamID+":tickets", ticket.ID, data).Err()
}

func GetTickets(teamID string) ([]Ticket, error) {
	vals, err := rdb.HGetAll(ctx, "team:"+teamID+":tickets").Result()
	if err != nil {
		return nil, err
	}
	var tickets []Ticket
	for _, val := range vals {
		var t Ticket
		json.Unmarshal([]byte(val), &t)
		tickets = append(tickets, t)
	}
	return tickets, nil
}

func DeleteTicket(teamID string, ticketID string) error {
	return rdb.HDel(ctx, "team:"+teamID+":tickets", ticketID).Err()
}

func SaveBoardState(teamID string, hidden bool) error {
	val := "0"
	if hidden {
		val = "1"
	}
	return rdb.Set(ctx, "team:"+teamID+":hidden", val, 0).Err()
}

func GetBoardState(teamID string) (bool, error) {
	val, err := rdb.Get(ctx, "team:"+teamID+":hidden").Result()
	if err == redis.Nil {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return val == "1", nil
}
