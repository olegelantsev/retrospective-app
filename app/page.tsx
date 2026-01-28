"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";

export default function Home() {
  const [teamName, setTeamName] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const createTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;

    setLoading(true);
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: teamName }),
      });

      if (!res.ok) throw new Error("Failed to create team");

      const team = await res.json();
      if (team.organizer_token) {
        localStorage.setItem(`retro_organizer_token_${team.id}`, team.organizer_token);
      }
      router.push(`/${team.id}`);
    } catch (error) {
      console.error(error);
      alert("Error creating team. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8 sm:p-20 relative overflow-hidden">
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 transition-opacity"></div>

      <main className="flex flex-col items-center gap-8 max-w-2xl text-center z-10">
        <div className="flex items-center gap-2 text-cyan-400 mb-4 animate-pulse">
          <Sparkles size={24} />
          <span className="text-sm uppercase tracking-widest font-semibold">Real-time Retrospectives</span>
        </div>

        <h1 className="text-5xl sm:text-7xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-600 pb-2">
          Antigravity Retro
        </h1>

        <p className="text-lg text-slate-300 max-w-md">
          Collaborate with your team in real-time. Uncover insights, vote on ideas, and wrap up with actionable items.
        </p>

        <form onSubmit={createTeam} className="w-full max-w-md mt-8 flex flex-col gap-4">
          <input
            type="text"
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Enter Team Name..."
            className="w-full p-4 rounded-xl glass text-lg placeholder:text-slate-500 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50 transition-all"
            autoFocus
          />
          <button
            type="submit"
            disabled={loading}
            className="group w-full p-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-lg hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Creating..." : "Start Retrospective"}
            {!loading && <ArrowRight className="group-hover:translate-x-1 transition-transform" />}
          </button>
        </form>
      </main>

      <footer className="absolute bottom-8 text-sm text-slate-600 z-10">
        Built with Go, Redis, and Next.js
      </footer>
    </div>
  );
}
