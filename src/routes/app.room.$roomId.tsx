import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Send, Copy, Edit3, Loader2, Video } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/room/$roomId")({
  component: RoomPage,
});

type Room = {
  id: string;
  name: string;
  invite_code: string;
  video_url: string | null;
  video_title: string | null;
  owner_id: string;
};

type Message = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
};

type Profile = { id: string; username: string | null; avatar_url: string | null };

function RoomPage() {
  const { roomId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [videoBlobUrl, setVideoBlobUrl] = useState<string>("");

  useEffect(() => {
    async function prepareVideo() {
      if (!room?.video_url || getYouTubeId(room.video_url)) {
        setVideoBlobUrl("");
        return;
      }

      try {
        const response = await fetch(room.video_url, {
          headers: {
            "ngrok-skip-browser-warning": "true",
          },
        });

        const blob = await response.blob();
        const localUrl = URL.createObjectURL(blob);
        setVideoBlobUrl(localUrl);
      } catch (err) {
        console.error("Erro ao carregar vídeo:", err);
      }
    }

    prepareVideo();

    return () => {
      if (videoBlobUrl) {
        URL.revokeObjectURL(videoBlobUrl);
      }
    };
  }, [room?.video_url]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [text, setText] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editUrl, setEditUrl] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load room + messages
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data: r, error } = await supabase.from("rooms").select("*").eq("id", roomId).maybeSingle();
      if (error || !r) {
        toast.error("Sala não encontrada ou sem acesso");
        navigate({ to: "/app" });
        return;
      }
      if (cancelled) return;
      setRoom(r);
      setEditUrl(r.video_url || "");
      setEditTitle(r.video_title || "");

      const { data: ms } = await supabase
        .from("messages").select("*").eq("room_id", roomId)
        .order("created_at", { ascending: true }).limit(200);
      if (!cancelled) setMessages(ms || []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [roomId, user, navigate]);

  // Realtime: messages + room updates
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`room:${roomId}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `room_id=eq.${roomId}` },
        (payload) => setMessages((m) => [...m, payload.new as Message]))
      .on("postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        (payload) => setRoom((r) => r ? { ...r, ...(payload.new as Room) } : r))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [roomId, user]);

  // Load missing profiles for displayed messages
  useEffect(() => {
    const missing = [...new Set(messages.map((m) => m.user_id))].filter((id) => !profiles[id]);
    if (missing.length === 0) return;
    supabase.from("profiles").select("id, username, avatar_url").in("id", missing).then(({ data }) => {
      if (data) setProfiles((p) => ({ ...p, ...Object.fromEntries(data.map((d) => [d.id, d])) }));
    });
  }, [messages, profiles]);

  // Autoscroll
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !text.trim()) return;
    const content = text.trim();
    setText("");
    const { error } = await supabase.from("messages").insert({ room_id: roomId, user_id: user.id, content });
    if (error) toast.error(error.message);
  };

  const saveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase
      .from("rooms")
      .update({ video_url: editUrl || null, video_title: editTitle || null })
      .eq("id", roomId);
    if (error) toast.error(error.message);
    else { setEditOpen(false); toast.success("Vídeo atualizado"); }
  };

  const copyCode = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.invite_code);
    toast.success("Código copiado");
  };

  if (loading || !room) {
    return <div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>;
  }

  const isOwner = user?.id === room.owner_id;
  const ytId = room.video_url ? extractYouTubeId(room.video_url) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
      <div className="mb-4 flex items-center justify-between gap-3 flex-wrap">
        <Link to="/app" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Salas
        </Link>
        <div className="flex items-center gap-2">
          <button onClick={copyCode} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border hover:border-primary/60 text-xs font-mono tracking-wider transition-colors">
            <Copy className="size-3" /> {room.invite_code}
          </button>
          {isOwner && (
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline"><Edit3 className="size-3.5 mr-1.5" />Vídeo</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Trocar vídeo</DialogTitle></DialogHeader>
                <form onSubmit={saveVideo} className="space-y-4">
                  <div>
                    <Label htmlFor="et">Título</Label>
                    <Input id="et" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="eu">URL (MP4 ou YouTube)</Label>
                    <Input id="eu" value={editUrl} onChange={(e) => setEditUrl(e.target.value)} placeholder="https://..." />
                  </div>
                  <DialogFooter><Button type="submit" className="bg-gradient-hero">Salvar</Button></DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-4">
        {/* Player */}
        <div>
          <div className="aspect-video bg-black rounded-2xl overflow-hidden border border-border shadow-elevated">
            {ytId ? (
              <iframe
                key={ytId}
                src={`https://www.youtube.com/embed/${ytId}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : room.video_url ? (
              <video key={videoBlobUrl || room.video_url} src={videoBlobUrl || room.video_url} controls className="w-full h-full" crossOrigin="anonymous" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground gap-2">
                <Video className="size-12" />
                <p className="text-sm">Nenhum vídeo definido</p>
                {isOwner && <p className="text-xs">Clique em "Vídeo" para adicionar uma URL</p>}
              </div>
            )}
          </div>
          <h1 className="text-xl font-semibold mt-4">{room.name}</h1>
          {room.video_title && <p className="text-sm text-muted-foreground">{room.video_title}</p>}
        </div>

        {/* Chat */}
        <div className="bg-surface border border-border rounded-2xl flex flex-col h-[60vh] lg:h-[calc(100vh-180px)]">
          <div className="px-4 py-3 border-b border-border">
            <h2 className="font-semibold text-sm">Chat</h2>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3">
            {messages.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-8">Seja o primeiro a mandar uma mensagem</p>
            )}
            {messages.map((m) => {
              const p = profiles[m.user_id];
              const mine = m.user_id === user?.id;
              const name = p?.username || "anon";
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? "bg-gradient-hero text-primary-foreground" : "bg-background border border-border"}`}>
                    {!mine && <div className="text-[10px] font-medium text-primary-glow mb-0.5">{name}</div>}
                    <div className="whitespace-pre-wrap break-words">{m.content}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <form onSubmit={send} className="p-3 border-t border-border flex gap-2">
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Mensagem..." className="flex-1" />
            <Button type="submit" size="icon" className="bg-gradient-hero shrink-0" disabled={!text.trim()}>
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function extractYouTubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|v\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}
