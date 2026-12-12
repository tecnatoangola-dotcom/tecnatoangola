# Passagem de trabalho — Tecnocrata, perfil, admin renovado (Dezembro 2026)

Documento para uma nova sessão continuar o trabalho exactamente de onde ficou.
Escrito no fim da sessão de 12/12/2026.

---

## 1. Estado actual (resumo de 30 segundos)

| Passo | Estado |
| --- | --- |
| Código implementado (site + admin + APIs) | ✅ Feito |
| Build e lint do site e do admin | ✅ Sem erros |
| Commit local `fc9a546` no `master` | ✅ Feito (em `E:\Tecnato\repo`) |
| Commit deste ficheiro de passagem | ✅ Feito (commit a seguir ao `fc9a546`) |
| Migração da base de dados no Supabase | ⚠️ O utilizador diz que correu o SQL (“SQL Injetado!”), **mas ninguém verificou** |
| `git push origin master` (publica na Vercel) | ❌ **Por fazer** — a sessão anterior não tinha permissão de push |
| Verificação em produção | ❌ Por fazer |

**Próxima sessão deve:** (1) verificar a migração, (2) fazer `git push origin master`, (3) acompanhar o deploy na Vercel e testar em produção (lista na secção 7).

---

## 2. Contexto do projecto

- Monorepo `tecnatoangola-dotcom/tecnatoangola`, pasta local `E:\Tecnato\repo`, branch de produção **`master`** (deploy automático na Vercel).
- `site/` — Vite + React 19 + Tailwind v4, funções Vercel em `site/api/*`. Domínio `tecnatoangola.com`.
- `admin/` — Express (`admin/server/index.js`, exposto como função única `admin/api/index.mjs`) + React + Recharts. Projecto Vercel `tecnatoangola-admin`.
- Base de dados: Supabase, projecto **`ohcagdukycwuetaqwynd`** (o mesmo de `SUPABASE_URL` nos `.env`).
- Ficheiros Windows com **CRLF** no disco; o git guarda LF. Ao fazer commit a partir de Linux usar `git -c core.autocrlf=input …`.

## 3. O pedido original (resumo do plano do utilizador)

1. Admin: varredura aba a aba, back-end de cada aba, design limpo e bonito; modo claro/escuro (admin e site); navegação com ícones e indicador de aba activa; estados vazios com ilustração e acção; feedback visual imediato.
2. Admin back-end: dashboard (total, quantas com selo, estado médio), filtros avançados (selo, tipo, data, utilizador), log de auditoria, acção em massa, exportação CSV/PDF por aba, rascunhos da Tecnocrata organizados.
   **Não adicionar** modelos de resposta rápida (o utilizador disse que já existem).
3. Perfil do utilizador (site e admin) sincronizado: histórico de candidaturas com datas/estados/versões, mensagens directas, notificações internas, perfil público opcional.
4. Memórias persistentes da Tecnocrata por utilizador.
5. **Tecnocrata**: agente que ajuda a candidatar-se **sem dar ideias nem inventar**; pergunta, recolhe dados a conversar, formula a candidatura só com dados do utilizador, submete por ele, rascunho automático, validação em tempo real, histórico persistente, sugestão de documentos por tipo; vídeo até 50 MB (detecção, compressão automática, pré-visualização, gravação por webcam, sugerir WhatsApp após várias falhas); pergunta se quer comprovativo PDF (bonito); **selo Tecnocrata** nas candidaturas feitas com ajuda.
6. Admin: notificação quando entra candidatura com selo; chat de suporte em tempo real.
7. Varredura final de todo o ecossistema.

---

## 4. Commits

### `fc9a546` — feat: agente Tecnocrata, perfil do utilizador, admin renovado e modo escuro
73 ficheiros, +6388 / −933. Base anterior: `f69081f feat(candidatura): aceitar vídeos até 50 MB` (= `origin/master`).

### Commit seguinte — docs: passagem de trabalho
Só acrescenta este ficheiro (`HANDOFF-TECNOCRATA.md`).

Nenhum dos dois foi enviado para o GitHub ainda.

---

## 5. O que foi feito, ficheiro a ficheiro

### 5.1 Base de dados
- `admin/scripts/migracao-2026-12-tecnocrata.sql` — idempotente. Cria:
  - `candidatura_historico` (versões/estados/notas por referência),
  - `auditoria` (actor_tipo, actor, accao, alvo, detalhes jsonb, ip),
  - `mensagens` (utilizador ⇄ admin, lida_utilizador/lida_admin),
  - `notificacoes` (destino `utilizador|admin`),
  - `tecnocrata_memorias` (1 linha por user_id: factos jsonb, resumo, total_sessoes),
  - `tecnocrata_rascunhos` (referência reservada, dados jsonb, em_falta, progresso, estado `em_curso|submetido|abandonado`, tentativas_video, conversa_id),
  - colunas novas: `candidaturas.selo_tecnocrata/origem/versao/actualizado_em`, `ai_conversas.user_id/modo`, `perfis.telefone/whatsapp/municipio/bio/contacto_preferido/aceita_notificacoes/perfil_publico/campos_publicos/actualizado_em`.
  - RLS activa **sem políticas** nas tabelas novas → só a service key acede (o browser passa sempre pelas APIs).
  - Faz backfill: uma linha `criada` no histórico para cada candidatura existente. Termina com `notify pgrst, 'reload schema'`.
- `admin/scripts/migracao-2026-12-tecnocrata.mjs` — corre o SQL via `pg` com `DB_*` do `admin/.env`.
- **Todo o código tolera a migração em falta** (mostra aviso “Migração pendente” em vez de partir).

### 5.2 Site — APIs (Vercel)
- `site/api/_lib/servidor.mjs` — cliente Supabase com service key, CORS/origens, validação do token (`sb.auth.getUser`), rate limit, helpers `auditar`, `notificar`, `historico`, `gerarReferencia`. (Prefixo `_` → não vira função.)
- `site/api/conta.mjs` — `GET ?accao=resumo|contadores|mensagens|notificacoes|publico&id=`; `POST {accao: perfil|mensagem|notificacoes_lidas|candidatura_registada}`.
- `site/api/tecnocrata.mjs` — `GET` (estado: rascunho, conversa, memória, saudação personalizada); `POST {accao: mensagem|campo|video_falhou|submeter|reiniciar}`.
  - Prompt de sistema proíbe dar ideias; o modelo devolve um bloco `<dados>{…}</dados>` que o servidor **valida** (`validarCampo`) antes de guardar. Descrição só entra depois de `descricao_confirmada`.
  - Remove `<think>…</think>` do modelo de raciocínio.
  - **Modo guiado** se a NVIDIA falhar ou não houver chave: pergunta campo a campo e guarda as palavras do utilizador.
  - `submeter`: valida campos obrigatórios, confirma que vídeo e foto existem no bucket em `<referencia>/`, insere candidatura com `selo_tecnocrata=true, origem='tecnocrata'`, histórico, auditoria, notificações (admin: “Nova candidatura com selo Tecnocrata”; utilizador: submetida) e actualiza a memória.
  - Modelo: `TECNOCRATA_MODEL` ou `NVIDIA_MODEL` (env), chave `NVIDIA_API_KEY` (já existia).
- `site/vite.config.js` — plugin `funcoesDev()` corre `/api/conta` e `/api/tecnocrata` no `npm run dev`; workbox ignora os chunks do jsPDF.
- `site/vercel.json` e `site/public/_headers` — `Permissions-Policy: camera=(self), microphone=(self)` (webcam); `noindex` para `/tecnocrata` e `/p/*`.

### 5.3 Site — frontend
- `site/src/lib/regrasCandidatura.js` — fonte única: municípios, áreas, limites (vídeo 50 MB/60 s), `CAMPOS`, `validarCampo`, `camposEmFalta`, `obrigatoriosEmFalta`, `documentosSugeridos` por área. Usado pelo browser **e** pelo servidor.
- `site/src/pages/TecnocrataPage.jsx` — `/tecnocrata` (exige conta): chat + painel de rascunho (campos editáveis, progresso, documentos sugeridos), `VideoCaptura`, foto, consentimento, submeter com selo, pergunta e gera PDF.
- `site/src/components/tecnocrata/VideoCaptura.jsx` + `site/src/lib/video.js` — leitura de metadados, compressão automática (canvas + MediaRecorder + WebAudio, em tempo real) se > 50 MB, pré-visualização, gravação por webcam (máx. 60 s), contagem de falhas → cartão WhatsApp após 3.
- `site/src/lib/comprovativo.js` — PDF A4 com jsPDF (carregado só quando pedido): referência, selo desenhado, dados, descrição, próximos passos.
- `site/src/pages/Perfil.jsx` — reescrito com abas: Candidaturas (histórico/versões/PDF/perguntar), Mensagens (actualiza a cada 8 s), Notificações, Dados e contacto, Perfil público.
- `site/src/pages/PerfilPublicoPage.jsx` — `/p/:id`.
- `site/src/lib/conta.js` — cliente das APIs com token; `useContadores` (sino no cabeçalho).
- `site/src/lib/tema.js` + `site/public/tema.js` (carregado no `<head>`, evita flash) — modo claro/escuro; `site/src/index.css` com tokens (`surface`, `night`, `ok`) e `:root.dark`.
- Tokens de cor aplicados em todos os componentes (`bg-white→bg-surface`, secções escuras `bg-night`, botões `text-paper`, amarelo com `text-night`).
- `Header.jsx` — botão de tema, sino com contador, link Tecnocrata no menu móvel.
- `CandidaturaPage.jsx` — banner “Candidatar com a Tecnocrata”, compressão automática no formulário clássico, chama `candidatura_registada` (histórico + aviso ao admin).
- `AISupport.jsx` — botão “Candidatar-me com a Tecnocrata”, nome no feminino.
- `App.jsx` — rotas `/tecnocrata`, `/p/:id`; esconde a barra móvel e o botão flutuante em `/tecnocrata`.
- `Entrar.jsx`/`Registar.jsx` — suportam `?voltar=/caminho`.

### 5.4 Admin
- `admin/server/operacao.js` (novo) — rotas: `GET /api/contadores`, `GET/POST /api/notificacoes(/lidas)`, `GET /api/auditoria`, `POST /api/candidaturas/lote`, `GET /api/candidaturas/:ref/historico`, `GET /api/mensagens`, `GET/POST /api/mensagens/:userId`, `GET /api/tecnocrata/rascunhos(/:id/conversa)`, `GET /api/users/:id`, `PATCH /api/users/:id/perfil`; função `decidirCandidatura` (sobe versão, histórico, auditoria, notifica o utilizador).
- `admin/server/index.js` — regista as rotas, auditoria em login/apagar/editar site; dashboard com `selo` e `estado_medio`; PATCH de candidatura usa `decidirCandidatura`; Excel com coluna Selo/Versão; corrigido `createSignedUrl` (estava em ms em vez de s).
- `admin/src/components/ui.jsx` — toasts, `Botao`, `CabecalhoPagina`, `EstadoVazio`, `Kpi`, `SeloTecnocrata`, `BotoesExportar` (CSV/PDF), `Modal` (via portal).
- `admin/src/lib/exportar.js` — CSV (BOM, `;`) e PDF (jspdf-autotable).
- `admin/src/components/Layout.jsx` — sidebar escura com grupos, ícones, indicador e contadores; tema; sino de notificações; toast quando entra selo novo; ChatAdmin escondido em `/mensagens`.
- Páginas novas: `Tecnocrata.jsx` (rascunhos + conversa), `Mensagens.jsx` (suporte, actualiza a cada 5 s), `Auditoria.jsx`.
- `Candidaturas.jsx` — reescrita: filtros (selo, tipo/área, município, datas, utilizador), lista/pipeline, acção em massa no servidor, detalhe com abas Avaliar/Dados/Histórico, botão Mensagem, deep-link `?ref=`.
- `Usuarios.jsx` — reescrita: filtros, KPIs, detalhe com perfil editável (sincroniza com o site), candidaturas+histórico, memória Tecnocrata, actividade, zona de perigo.
- `Dashboard.jsx` — bloco Selo Tecnocrata + Estado médio + exportação; corrigida cor do gráfico de estados.
- `index.css` — tokens + `:root.dark`; animação `panel-rise` só de opacidade (um transform prendia os modais fixos).
- Dependências novas: `jspdf` (site e admin), `jspdf-autotable` (admin). Lockfiles actualizados.

---

## 6. Verificações já feitas
- `oxlint` sem erros; `vite build` do site e do admin OK.
- Capturas Playwright com dados simulados (admin claro/escuro, site claro/escuro, telemóvel).
- Fluxo completo da Tecnocrata testado com Supabase simulado em memória (guiado e IA simulada): rascunho → submissão com selo → 3 notificações → memória → saudação “Bem-vindo de volta”. Município inválido recusado; descrição só após confirmação.
- **Não** testado contra o Supabase real nem a NVIDIA real.

---

## 7. O que falta fazer (por ordem)

1. **Verificar a migração** no Supabase (SQL Editor ou ligação directa):
   ```sql
   select
     (select count(*) from information_schema.tables where table_schema='public'
       and table_name in ('auditoria','mensagens','notificacoes','candidatura_historico','tecnocrata_memorias','tecnocrata_rascunhos')) as tabelas_novas,   -- esperado 6
     (select count(*) from information_schema.columns where table_schema='public' and table_name='candidaturas'
       and column_name in ('selo_tecnocrata','origem','versao','actualizado_em')) as colunas_candidaturas,  -- esperado 4
     (select count(*) from information_schema.columns where table_schema='public' and table_name='perfis'
       and column_name in ('whatsapp','perfil_publico','campos_publicos','bio')) as colunas_perfis;        -- esperado 4
   ```
   Se faltar algo, voltar a correr `admin/scripts/migracao-2026-12-tecnocrata.sql` (é idempotente).
2. **Publicar:** `cd E:\Tecnato\repo && git push origin master`.
3. **Acompanhar o deploy** dos dois projectos Vercel (site e `tecnatoangola-admin`). Variáveis já existentes chegam (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `NVIDIA_API_KEY` no site). Opcional: `TECNOCRATA_MODEL`.
4. **Testes em produção:**
   - Site: modo escuro; `/candidatura` (banner + envio clássico); entrar e abrir `/tecnocrata` (saudação, mensagem, campo editado, vídeo, foto, submeter, PDF); `/perfil` (5 abas, enviar mensagem, perfil público e `/p/<id>`); sino no cabeçalho.
   - Admin: notificação “Nova candidatura com selo Tecnocrata”; Candidaturas (filtros, selo, lote, histórico); Mensagens (responder; o utilizador recebe notificação); Tecnocrata (rascunho visível com conversa); Auditoria (eventos aparecem); Utilizadores (editar perfil reflecte no site); CSV/PDF em cada aba.
   - Webcam: confirmar que o header `Permissions-Policy` permite câmara.
5. **Segurança:** a palavra-passe da base de dados foi escrita no chat da sessão anterior → **mudar** em Supabase → Project Settings → Database → Reset password e actualizar `DB_PASSWORD` no `admin/.env` (só scripts locais usam).

## 8. Limitações e decisões conhecidas
- A Tecnocrata exige conta (memória, rascunho, notificações). O formulário clássico continua aberto a todos.
- “Tempo real” = polling (5–10 s), não Supabase Realtime.
- Compressão de vídeo é em tempo real (≈ duração do vídeo) e pode falhar em Safari antigo → mensagem de erro + WhatsApp.
- Respostas rápidas no chat do admin **não** foram adicionadas (pedido explícito).
- `admin/src/pages/Relatorios.jsx` só teve ajustes de numeração/cores; exportação Excel original mantida.
- Aviso do lint pré-existente em `RelatoriosConversa.jsx:409` (setState em effect) — não é erro.
