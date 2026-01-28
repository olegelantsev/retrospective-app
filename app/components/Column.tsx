"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Ticket } from "../types";
import TicketCard from "./Ticket";
import { Plus } from "lucide-react";
import { v4 as uuidv4 } from "uuid";

interface ColumnProps {
    id: string;
    title: string;
    tickets: Ticket[];
    addTicket: (t: Ticket) => void;
    updateTicket: (t: Ticket) => void;
    deleteTicket: (id: string) => void;
    hidden: boolean;
    currentUserId: string;
}

export default function Column({ id, title, tickets, addTicket, updateTicket, deleteTicket, hidden, currentUserId }: ColumnProps) {
    const { setNodeRef } = useDroppable({ id });

    const createTicket = () => {
        const newTicket: Ticket = {
            id: uuidv4(),
            column: id as any,
            text: "",
            votes: 0,
            owner_id: currentUserId,
        };
        addTicket(newTicket);
    };

    return (
        <div className="flex flex-col h-full bg-slate-900/50 rounded-xl border border-slate-800 backdrop-blur-sm flex-1 min-w-[300px]">
            <div className={`p-4 border-b border-slate-800 flex justify-between items-center rounded-t-xl ${id === "good" ? "bg-green-900/20 text-green-400" : id === "improve" ? "bg-amber-900/20 text-amber-400" : "bg-blue-900/20 text-blue-400"}`}>
                <h2 className="font-bold text-lg uppercase tracking-wide">{title}</h2>
                <span className="text-xs opacity-50 font-mono bg-black/20 px-2 py-1 rounded">{tickets.length}</span>
            </div>

            <div ref={setNodeRef} className="flex-1 p-4 space-y-3 overflow-y-auto min-h-[200px]">
                <SortableContext items={tickets.map(t => t.id)} strategy={verticalListSortingStrategy}>
                    {tickets.map((ticket) => (
                        <TicketCard
                            key={ticket.id}
                            ticket={ticket}
                            updateTicket={updateTicket}
                            deleteTicket={deleteTicket}
                            hidden={hidden}
                            currentUserId={currentUserId}
                        />
                    ))}
                </SortableContext>

                {tickets.length === 0 && (
                    <div className="text-center p-8 border-2 border-dashed border-slate-800 rounded-lg text-slate-600 italic mb-2">
                        Drop here or add new
                    </div>
                )}

                <button
                    onClick={createTicket}
                    className="w-full py-3 rounded-lg border border-dashed border-slate-700 text-slate-500 hover:text-slate-300 hover:border-slate-500 hover:bg-slate-800/50 transition-all flex items-center justify-center gap-2 group"
                >
                    <Plus size={18} className="group-hover:scale-110 transition-transform" /> Add Ticket
                </button>
            </div>
        </div>
    );
}
