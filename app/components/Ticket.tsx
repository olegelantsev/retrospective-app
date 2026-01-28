"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Ticket } from "../types";
import { ThumbsUp, Trash2, GripVertical } from "lucide-react";
import { useState, useRef, useEffect } from "react";

interface TicketProps {
    ticket: Ticket;
    updateTicket: (t: Ticket) => void;
    deleteTicket: (id: string) => void;
    hidden: boolean;
    isOverlay?: boolean;
    currentUserId?: string;
}

export default function TicketCard({ ticket, updateTicket, deleteTicket, hidden, isOverlay, currentUserId }: TicketProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id: ticket.id, disabled: isOverlay });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
    };

    const isOwner = currentUserId && ticket.owner_id === currentUserId;
    const [isEditing, setIsEditing] = useState(isOwner && ticket.text === "");
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (isEditing && textareaRef.current) {
            textareaRef.current.focus();
        }
    }, [isEditing]);

    const handleVote = (e: React.MouseEvent) => {
        e.stopPropagation(); // prevent drag
        updateTicket({ ...ticket, votes: ticket.votes + 1 });
    };

    const handleBlur = () => {
        if (ticket.text.trim() === "") {
            // deleteTicket(ticket.id); // Maybe don't auto delete, allow empty for a moment?
        }
        setIsEditing(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            setIsEditing(false);
        }
    }

    // Determine opacity/blur
    const shouldBlur = hidden && !isOwner;
    const canEdit = !hidden || isOwner;

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`relative group bg-slate-800 rounded-lg p-3 border border-slate-700 shadow-lg hover:border-slate-500 transition-colors ${isOverlay ? 'cursor-grabbing rotate-2 scale-105 z-50' : ''}`}
        >
            {!isEditing && (
                <div
                    {...attributes}
                    {...listeners}
                    className="absolute top-2 right-2 p-1 text-slate-600 hover:text-slate-400 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity z-10"
                >
                    <GripVertical size={16} />
                </div>
            )}

            {isEditing ? (
                <textarea
                    ref={textareaRef}
                    className="w-full bg-transparent text-slate-100 resize-none outline-none text-sm min-h-[60px]"
                    value={ticket.text}
                    onChange={(e) => updateTicket({ ...ticket, text: e.target.value })}
                    onBlur={handleBlur}
                    onKeyDown={handleKeyDown}
                    placeholder="Type your thought..."
                />
            ) : (
                <div onClick={() => canEdit && setIsEditing(true)} className={`min-h-[60px] ${canEdit ? 'cursor-text' : 'cursor-default'}`}>
                    <p
                        className={`text-sm text-slate-200 whitespace-pre-wrap transition-opacity ${shouldBlur ? 'select-none opacity-50' : ''}`}
                        style={{ filter: shouldBlur ? 'blur(12px)' : 'none' }}
                    >
                        {ticket.text || "Empty ticket..."}
                    </p>
                </div>
            )}

            <div className="flex justify-between items-center mt-3 pt-2 border-t border-slate-700/50">
                <button
                    onClick={handleVote}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-400 transition-colors px-2 py-1 rounded bg-slate-900/50 hover:bg-slate-700"
                >
                    <ThumbsUp size={12} />
                    {ticket.votes}
                </button>

                <button
                    onClick={() => deleteTicket(ticket.id)}
                    className="text-slate-600 hover:text-red-400 transition-colors p-1 opacity-0 group-hover:opacity-100"
                >
                    <Trash2 size={14} />
                </button>
            </div>
            {ticket.creator_name && (
                <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-900/40 text-[10px] text-slate-400 pointer-events-none">
                    {ticket.creator_name}
                </div>
            )}
        </div>
    );
}
