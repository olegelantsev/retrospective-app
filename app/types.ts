export interface Team {
    id: string;
    name: string;
    organizer_token?: string;
}

export interface Ticket {
    id: string;
    column: "good" | "improve" | "actions";
    text: string;
    votes: number;
    owner_id: string;
    creator_name?: string;
}

export interface RetroBoardState {
    tickets: Ticket[];
}
