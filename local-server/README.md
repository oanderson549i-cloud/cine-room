# Cineroom — Servidor de mídia local

Este servidor Node.js/Express roda na **sua máquina** e serve vídeos MP4 da pasta `./videos` via streaming HTTP (com suporte a HTTP Range, então o seek funciona no `<video>` do navegador).

> ⚠️ Este servidor **não roda na Lovable**. A Lovable é serverless (Cloudflare Workers) e não tem filesystem persistente. Por isso, este código vive separado em `local-server/` e você executa na sua máquina.

## Instalação

```bash
cd local-server
npm install
```

## Uso

1. Coloque seus vídeos na pasta `local-server/videos/` (ou use o endpoint `/upload`).
2. Rode o servidor:

```bash
npm start
```

Por padrão escuta em `http://localhost:4000`.

3. Para usar os vídeos no app **Cineroom** (que roda na nuvem), você precisa expor o servidor para a internet. Use o **ngrok**:

```bash
ngrok http 4000
```

O ngrok te dá uma URL pública tipo `https://abc123.ngrok-free.app`. Copie ela.

4. No Cineroom, ao criar/editar uma sala, cole a URL completa do vídeo:

```
https://abc123.ngrok-free.app/stream/meu-filme.mp4
```

Pronto — o vídeo vai tocar via streaming direto da sua máquina.

## Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| GET    | `/videos`              | Lista os arquivos na pasta |
| POST   | `/upload`              | Upload multipart (campo `video`), até 5 GB |
| GET    | `/stream/:nome`        | Streaming com HTTP Range |
| DELETE | `/videos/:nome`        | Remove um vídeo |

## Notas

- CORS está liberado (`*`) — apropriado para uso pessoal. Para produção, restrinja ao domínio do app.
- O servidor não tem autenticação. Em redes públicas, considere proteger o ngrok com basic auth (`ngrok http 4000 --basic-auth="user:senha"`).
- Formatos suportados: `.mp4`, `.webm`, `.mov`, `.mkv` (MKV pode não tocar em todos navegadores).
