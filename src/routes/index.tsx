import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Play, Users, MessageCircle, Lock } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/app" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="border-b border-border/50 backdrop-blur-xl sticky top-0 z-50 bg-background/60">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-8 rounded-lg bg-gradient-hero shadow-glow" />
            <span className="font-display text-lg font-semibold">Cineroom</span>
          </div>
          <Link to="/auth">
            <Button variant="ghost" size="sm">Entrar</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-hero opacity-10 blur-3xl" />
        <div className="relative max-w-5xl mx-auto px-6 py-24 md:py-32 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-border bg-surface text-xs text-muted-foreground mb-6">
            <span className="size-1.5 rounded-full bg-primary-glow animate-pulse" />
            Pronto para sessões privadas
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
            Assista junto.<br />
            <span className="bg-gradient-hero bg-clip-text text-transparent">Em qualquer lugar.</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
            Crie salas privadas, convide um amigo e curtam vídeos com chat ao vivo.
            Direto do seu servidor local ou de qualquer URL.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/auth">
              <Button size="lg" className="bg-gradient-hero hover:opacity-90 shadow-glow w-full sm:w-auto">
                Criar conta grátis
              </Button>
            </Link>
            <Link to="/auth">
              <Button size="lg" variant="outline" className="w-full sm:w-auto">
                Já tenho conta
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20 grid md:grid-cols-3 gap-6">
        {[
          { icon: Lock, title: "Salas privadas", desc: "Cada sala tem código de convite único. Só quem você convidar entra." },
          { icon: MessageCircle, title: "Chat em tempo real", desc: "Comente, ria e reaja enquanto o vídeo rola. Sem atraso." },
          { icon: Play, title: "Player flexível", desc: "URL de MP4, YouTube ou seu próprio servidor de mídia local." },
        ].map((f) => (
          <div key={f.title} className="p-6 rounded-2xl bg-surface border border-border hover:border-primary/50 transition-colors">
            <f.icon className="size-8 text-primary mb-4" />
            <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
            <p className="text-sm text-muted-foreground">{f.desc}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-border/50 py-8 text-center text-sm text-muted-foreground">
        <Users className="size-4 inline mr-1" /> Feito para sessões com amigos.
      </footer>
    </div>
  );
}
