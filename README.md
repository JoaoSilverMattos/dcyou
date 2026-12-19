# dcyou

**Um lugar só seu.** Uma página de perfil para quem vive no Discord: seus jogos, livros, filmes, músicas e pensamentos num só endereço, `dcyou.com.br/@voce`, montado do seu jeito.

🔗 **No ar:** https://dcyou.com.br · 🚧 em desenvolvimento ativo

![Página inicial do dcyou](docs/home.png)

## O que dá para fazer

- **Perfil personalizável**: tema, capa, avatar, status do Discord ao vivo e mural de pensamentos.
- **Estante**: jogos, livros e filmes buscados em APIs públicas, com avaliação própria.
- **Assistente de IA (Gemini)**: você conversa, por texto ou áudio, e ele monta e ajusta o perfil por você (tema, estante, textos), com histórico para desfazer.
- **Rede**: explorar perfis, seguir, curtir, contador de visitas e filtro por servidor do Discord.
- **Login com Discord ou Google** (Supabase Auth) e apoio via Pix.

## Stack

| Camada | Tecnologia |
|---|---|
| Front | Next.js 15 (App Router), React 19, TypeScript, CSS Modules |
| Back | Route Handlers do Next, validação com Zod, `sanitize-html` |
| Dados e auth | Supabase (Postgres, Row Level Security, RPCs, OAuth) |
| IA | Google Gemini com *function calling* (ferramentas de perfil e estante) |
| Deploy | Vercel |

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # preencha com as suas chaves do Supabase e do Gemini
npm run dev
```

Abra http://localhost:3000.

## Autor

Feito por **João de Mattos** · [portfólio](https://joao-de-mattos.vercel.app) · [GitHub](https://github.com/JoaoSilverMattos)
