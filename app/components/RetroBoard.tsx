"use client";

import { useState } from "react";
import { DndContext, DragOverlay, closestCorners, KeyboardSensor, PointerSensor, useSensor, useSensors, DragStartEvent, DragEndEvent, DragOverEvent } from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Ticket } from "../types";
import Column from "./Column";
import TicketCard from "./Ticket";
import { Eye, EyeOff } from "lucide-react";

interface RetroBoardProps {
    tickets: Ticket[];
    addTicket: (ticket: Ticket) => void;
    updateTicket: (ticket: Ticket) => void;
    deleteTicket: (id: string) => void;
    hidden: boolean;
    toggleHidden: () => void;
    isOrganizer: boolean;
    currentUserId: string;
}

export default function RetroBoard({ tickets, addTicket, updateTicket, deleteTicket, hidden, toggleHidden, isOrganizer, currentUserId }: RetroBoardProps) {
    const [activeId, setActiveId] = useState<string | null>(null);

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const columns = ["good", "improve", "actions"];

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const handleDragOver = (event: DragOverEvent) => {
        // Optional: Moving between containers logic handled in DragEnd for simplicity/persistence
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        setActiveId(null);

        if (!over) return;

        const activeId = active.id as string;
        const overId = over.id as string;

        // Find ticket
        const ticket = tickets.find(t => t.id === activeId);
        if (!ticket) return;

        // Check if dropped on a column or a ticket
        let newColumn = overId;
        if (!columns.includes(overId)) {
            // Dropped on a ticket? Find its column
            const overTicket = tickets.find(t => t.id === overId);
            if (overTicket) {
                newColumn = overTicket.column;
            } else {
                return; // Unknown drop target
            }
        }

        if (ticket.column !== newColumn) {
            // Move to new column
            // If moving to actions, maybe trigger edit?
            // For now, just move.
            updateTicket({ ...ticket, column: newColumn as any });
        }
    };

    const activeTicket = tickets.find(t => t.id === activeId);

    return (
        <div className="h-full flex flex-col">
            <div className="flex justify-end mb-4 h-10">
                {isOrganizer && (
                    <button onClick={toggleHidden} className="flex items-center gap-2 px-4 py-2 rounded-lg glass glass-hover text-sm font-medium transition-all">
                        {hidden ? <Eye size={16} /> : <EyeOff size={16} />}
                        {hidden ? "Reveal Tickets" : "Hide Tickets"}
                    </button>
                )}
            </div>

            <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
            >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-full min-h-[500px]" id="retro-board">
                    {columns.map((col) => (
                        <Column
                            key={col}
                            id={col}
                            title={col === "good" ? "Went Well" : col === "improve" ? "To Improve" : "Action Items"}
                            tickets={tickets.filter(t => t.column === col)}
                            addTicket={addTicket}
                            updateTicket={updateTicket}
                            deleteTicket={deleteTicket}
                            hidden={hidden}
                            currentUserId={currentUserId}
                        />
                    ))}
                </div>

                <DragOverlay>
                    {activeTicket ? <TicketCard ticket={activeTicket} updateTicket={() => { }} deleteTicket={() => { }} hidden={hidden} isOverlay /> : null}
                </DragOverlay>
            </DndContext>
        </div>
    );
}
