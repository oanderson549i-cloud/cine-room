import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Plus, Play, Users, LogIn, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/")({
  component: Dashboard,
});

type Room = {
  id: string;
  name: string;
  invite_code: string;
  video_title: string | null;
  owner_id: string;
  created_at: string;
};

function genCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [name, setName] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("rooms")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setRooms(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("rooms")
      .insert({
        name,
        invite_code: genCode(),
        video_url: videoUrl || null,
        video_title: videoTitle || null,
        owner_id: user.id,
      })
      .select()
      .single();
    setBusy(false);
    if (error) return toast.error(error.message);
    setCreateOpen(false);
    setName(""); setVideoUrl(""); setVideoTitle("");
    navigate({ to: "/app/room/$roomId", params: { roomId: data.id } });
  };

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const code = joinCode.trim().toUpperCase();
    const { data: room, error } = await supabase
      .from("rooms")
      .select("id")
      .eq("invite_code", code)
      .maybeSingle();
    if (error || !room) { setBusy(false); return toast.error("Sala não encontrada"); }
    const { error: jErr } = await supabase
      .from("room_members")
      .insert({ room_id: room.id, user_id: user.id });
    setBusy(false);
    if (jErr && !jErr.message.includes("duplicate")) return toast.error(jErr.message);
    setJoinOpen(false);
    setJoinCode("");
    navigate({ to: "/app/room/$roomId", params: { roomId: room.id } });
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Suas salas</h1>
          <p className="text-muted-foreground text-sm mt-1">Crie uma nova ou entre com um código</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
            <DialogTrigger asChild>
              <Button variant="outline"><LogIn className="size-4 mr-2" />Entrar com código</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Entrar em uma sala</DialogTitle></DialogHeader>
              <form onSubmit={join} className="space-y-4">
                <div>
                  <Label htmlFor="code">Código de convite</Label>
                  <Input id="code" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} placeholder="ABC123" required className="uppercase" />
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={busy} className="bg-gradient-hero">
                    {busy && <Loader2 className="size-4 mr-2 animate-spin" />} Entrar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-hero hover:opacity-90 shadow-glow"><Plus className="size-4 mr-2" />Criar sala</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nova sala</DialogTitle></DialogHeader>
              <form onSubmit={create} className="space-y-4">
                <div>
                  <Label htmlFor="n">Nome da sala</Label>
                  <Input id="n" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sexta filme com a galera" required />
                </div>
                <div>
                  <Label htmlFor="vt">Título do vídeo (opcional)</Label>
                  <Input id="vt" value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} placeholder="O Poderoso Chefão" />
                </div>
                <div>
                  <Label htmlFor="vu">URL do vídeo (opcional)</Label>
                  <Input id="vu" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://seu-servidor.local/video.mp4" />
                  <p className="text-xs text-muted-foreground mt-1">URL de MP4 direto. Pode ser de um servidor local exposto via ngrok.</p>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={busy} className="bg-gradient-hero">
                    {busy && <Loader2 className="size-4 mr-2 animate-spin" />} Criar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="size-6 animate-spin text-primary" /></div>
      ) : rooms.length === 0 ? (
        <div className="text-center py-20 bg-surface rounded-2xl border border-border border-dashed">
          <Users className="size-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">Nenhuma sala ainda. Crie a primeira!</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((r) => (
            <Link key={r.id} to="/app/room/$roomId" params={{ roomId: r.id }}
              className="group block p-5 rounded-2xl bg-surface border border-border hover:border-primary/60 hover:shadow-glow transition-all">
              <div className="aspect-video rounded-lg bg-gradient-surface border border-border mb-4 flex items-center justify-center">
                <Play className="size-10 text-primary/60 group-hover:text-primary transition-colors" />
              </div>
              <h3 className="font-semibold mb-1 truncate">{r.name}</h3>
              <p className="text-xs text-muted-foreground truncate">{r.video_title || "Sem vídeo definido"}</p>
              <div className="mt-3 inline-flex items-center px-2 py-1 rounded-md bg-background text-[10px] font-mono tracking-wider text-primary-glow">
                {r.invite_code}
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
