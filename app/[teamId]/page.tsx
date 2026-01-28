"use client";

import { useEffect, useState, use } from "react";
import { Ticket, Team } from "../types";
import RetroBoard from "../components/RetroBoard";
import { Loader2, Share2, Download, User, Edit2 } from "lucide-react";
import html2canvas from "html2canvas";

import { v4 as uuidv4 } from "uuid";

export default function RetroPage({ params }: { params: Promise<{ teamId: string }> }) {
    const { teamId } = use(params);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [team, setTeam] = useState<Team | null>(null);
    const [ws, setWs] = useState<WebSocket | null>(null);
    const [connected, setConnected] = useState(false);
    const [hidden, setHidden] = useState(false);
    const [userId, setUserId] = useState<string>("");

    // User Identity
    const [userName, setUserName] = useState<string>("");
    const [isNameSet, setIsNameSet] = useState(false); // To track if we've checked localStorage
    const [isOrganizer, setIsOrganizer] = useState(false);
    const [showNameModal, setShowNameModal] = useState(false);

    // Load initial state
    useEffect(() => {
        // User ID
        let id = localStorage.getItem("retro_user_id");
        if (!id) {
            id = uuidv4();
            localStorage.setItem("retro_user_id", id);
        }
        setUserId(id);

        // User Name
        const storedName = localStorage.getItem("retro_user_name");
        if (storedName) {
            setUserName(storedName);
        }
        setIsNameSet(true);

        // Fetch team details
        fetch(`/api/teams/${teamId}`)
            .then((res) => {
                if (!res.ok) throw new Error("Team not found");
                return res.json();
            })
            .then(setTeam)
            .catch((err) => console.error(err));
    }, [teamId]);

    // WebSocket Connection
    useEffect(() => {
        if (!isNameSet || !userName) return;

        const protocol = window.location.protocol === "https:" ? "wss" : "ws";
        const organizerToken = localStorage.getItem(`retro_organizer_token_${teamId}`) || "";

        // Encode params
        const params = new URLSearchParams({
            team_id: teamId,
            user_id: userId,
            user_name: userName,
            organizer_token: organizerToken
        });

        const wsUrl = `${protocol}://${window.location.host}/ws?${params.toString()}`;
        const socket = new WebSocket(wsUrl);

        socket.onopen = () => {
            console.log("Connected to WS");
            setConnected(true);
        };

        socket.onmessage = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.type === "INIT") {
                setTickets(msg.payload || []);
                if (msg.hidden !== undefined) setHidden(msg.hidden);
                if (msg.is_organizer) setIsOrganizer(true);
            } else if (msg.type === "TICKET_ADD" || msg.type === "TICKET_UPDATE") {
                const newTicket = msg.payload;
                setTickets((prev) => {
                    const idx = prev.findIndex(t => t.id === newTicket.id);
                    if (idx >= 0) {
                        const newTickets = [...prev];
                        newTickets[idx] = newTicket;
                        return newTickets;
                    }
                    return [...prev, newTicket];
                });
            } else if (msg.type === "TICKET_DELETE") {
                setTickets(prev => prev.filter(t => t.id !== msg.payload.id));
            } else if (msg.type === "HIDE") {
                setHidden(true);
            } else if (msg.type === "UNHIDE") {
                setHidden(false);
            }
        };

        socket.onclose = () => setConnected(false);
        setWs(socket);

        return () => socket.close();
    }, [teamId, userId, userName, isNameSet]);

    const handleSaveName = (name: string) => {
        if (!name.trim()) return;
        localStorage.setItem("retro_user_name", name);
        setUserName(name);
        setShowNameModal(false);
    };

    const sendMsg = (type: string, payload: any) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type, payload }));
        }
    };

    const addTicket = (ticket: Ticket) => {
        const ticketWithMeta = {
            ...ticket,
            owner_id: userId,
            creator_name: userName
        };
        sendMsg("TICKET_ADD", ticketWithMeta);
    };

    const updateTicket = (ticket: Ticket) => {
        // Optimistic update
        setTickets(prev => prev.map(t => t.id === ticket.id ? ticket : t));
        sendMsg("TICKET_UPDATE", ticket);
    };

    const deleteTicket = (id: string) => {
        setTickets(prev => prev.filter(t => t.id !== id));
        sendMsg("TICKET_DELETE", { id });
    }

    const exportImage = async () => {
        const board = document.getElementById("retro-board");
        if (board) {
            const canvas = await html2canvas(board, { background: "#0f172a" } as any);
            const link = document.createElement("a");
            link.download = `retro-${team?.name}-${new Date().toISOString()}.png`;
            link.href = canvas.toDataURL();
            link.click();
        }
    };

    if (!isNameSet || !team) return <div className="flex h-screen items-center justify-center text-cyan-400"><Loader2 className="animate-spin" /></div>;

    // Show name modal if no name set yet
    if (!userName && !showNameModal) {
        // Force rendering the modal if we have no name
        // We can just render the modal directly here as a blocking UI
    }

    return (
        <div className="flex flex-col min-h-screen p-4 sm:p-8 relative">
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 pointer-events-none"></div>

            {/* Name Modal */}
            {(!userName || showNameModal) && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                    <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl w-full max-w-md shadow-2xl">
                        <h2 className="text-2xl font-bold text-white mb-4">Join Retrospective</h2>
                        <p className="text-slate-400 mb-6">Enter your name to join the session. This will be visible on your tickets.</p>
                        <form onSubmit={(e) => {
                            e.preventDefault();
                            const formData = new FormData(e.currentTarget);
                            handleSaveName(formData.get("name") as string);
                        }}>
                            <input
                                name="name"
                                type="text"
                                defaultValue={userName}
                                placeholder="Your Name"
                                className="w-full p-3 bg-slate-800 border border-slate-700 rounded-lg text-white mb-4 focus:ring-2 focus:ring-cyan-500 outline-none"
                                autoFocus
                            />
                            <button className="w-full p-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-lg transition-colors">
                                {userName ? "Update Name" : "Join Session"}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            <header className="flex flex-col sm:flex-row justify-between items-center mb-8 glass p-4 rounded-xl z-10 gap-4">
                <div>
                    <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">{team.name}</h1>
                    <div className={`text-xs flex items-center gap-2 ${connected ? 'text-green-400' : 'text-red-400'}`}>
                        <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-red-400'} animate-pulse`}></div>
                        {connected ? "Live" : "Disconnected"}
                        {isOrganizer && <span className="text-yellow-400 ml-2 border border-yellow-400/30 px-1 rounded text-[10px] uppercase">Organizer</span>}
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button onClick={() => setShowNameModal(true)} className="flex items-center gap-2 px-3 py-2 glass glass-hover rounded-lg text-slate-300 text-sm">
                        <User size={16} />
                        {userName}
                        <Edit2 size={12} className="opacity-50" />
                    </button>
                    <div className="w-px h-6 bg-slate-700 mx-2"></div>
                    <button onClick={() => {
                        navigator.clipboard.writeText(window.location.href);
                        alert("Copied to clipboard!");
                    }} className="p-2 glass glass-hover rounded-lg text-slate-300" title="Copy Link">
                        <Share2 size={20} />
                    </button>
                    <button onClick={exportImage} className="p-2 glass glass-hover rounded-lg text-slate-300" title="Export Image">
                        <Download size={20} />
                    </button>
                </div>
            </header>

            <main className="flex-1 z-10">
                <RetroBoard
                    tickets={tickets}
                    addTicket={addTicket}
                    updateTicket={updateTicket}
                    deleteTicket={deleteTicket}
                    hidden={hidden}
                    toggleHidden={() => {
                        const newHidden = !hidden;
                        setHidden(newHidden);
                        sendMsg(newHidden ? "HIDE" : "UNHIDE", {});
                    }}
                    isOrganizer={isOrganizer}
                    currentUserId={userId}
                />
            </main>
        </div>
    );
}
