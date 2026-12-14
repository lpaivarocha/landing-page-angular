---
name: publish-post
description: >-
  Fluxo editorial para transformar um rascunho em português (PT-BR) em um post revisado, adaptado culturalmente para francês do Québec (fr-CA) e inglês (en) preservando o espírito do texto original, e publicar na landing page (draft ou published) via script seguro.
---

# Skill: `publish-post` (Editorial Workflow & CMS Publisher)

## Objetivo
Ajudar o autor a transformar uma ideia ou rascunho em **Português (PT-BR)** em um artigo pronto para publicação nos **3 idiomas** da landing page (`pt-BR`, `fr-CA` e `en`) e, após aprovação explícita, publicá-lo diretamente na API CMS da VPS sem nunca expor credenciais no chat ou no Git.

## Regras Rígidas
1. **Preservar a voz e o espírito do autor:** nunca reescrever o texto com tom artificial, exagerado ou corporativo de IA. Mantenha a personalidade, a intenção, o ritmo e o nível técnico do texto original.
2. **Adaptação cultural, não tradução literal:**
   - **`fr-CA` (Francês do Québec):** use vocabulário natural do Québec em engenharia de software e IA (ex.: *courriel*, *logiciel*, *déploiement*, *flux de travail*, *infonuagique* quando natural, mantendo anglicismos técnicos amplamente aceitos no Québec como *framework*, *pipeline*, *API*, *prompt*, *Docker*). Evite expressões exclusivamente da França.
   - **`en` (Inglês):** natural, direto, idiomático e fiel à nuance e ao humor/tom do texto em português.
3. **Dois pontos obrigatórios de aprovação:** nunca pule direto para publicação sem o usuário aprovar (1) o texto em PT-BR e (2) as adaptações em `fr-CA` + `en` + metadados.
4. **Segurança de credenciais:** **NUNCA** leia, abra ou imprima `.env.publish.local` nem peça a senha do usuário no chat. A publicação acontece exclusivamente executando `node scripts/publish-post.mjs --file <caminho-json-temporario>`.
5. **Padrão seguro (`draft`):** sempre sugira `status: "draft"` por padrão; só envie `status: "published"` se o usuário pedir explicitamente.

---

## Passo a Passo

### Etapa 1 — Revisão em Português (`pt-BR`) [Approval Gate 1]
Quando o usuário enviar um rascunho ou ideia em português:
1. Revise **ortografia, concordância, pontuação e fluidez** preservando o estilo e o espírito do texto original.
2. Sugira melhorias pontuais (ex.: clareza de título, divisão em subtítulos Markdown `##`, ou resumo mais convidativo), listando brevemente o que mudou e por quê.
3. Apresente a versão revisada em **Markdown** (usando apenas recursos suportados pela landing page: `#`/`##`/`###`, parágrafos, `**negrito**`, `*itálico*`, `` `código` ``, blocos ```` ```lang ````, listas `-`/`1.`, citações `>` e links `[texto](https://...)`).
4. **PARE** e pergunte: *"Essa versão em português está aprovada ou quer ajustar algum trecho antes de eu gerar `fr-CA` e `en`?"*

### Etapa 2 — Adaptação (`fr-CA` e `en`) + Metadados [Approval Gate 2]
Somente após o usuário aprovar o texto em PT-BR:
1. Gere os metadados do post:
   - `slug`: minúsculo, sem acentos, palavras separadas por hífen (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), preferencialmente em inglês curto e claro.
   - `publishedAt`: data atual no formato `YYYY-MM-DD`.
   - `tags`: 2 a 5 tags curtas e sem duplicatas (ex.: `["AI", "Architecture", "Angular"]`).
   - `status`: `"draft"` (padrão) ou `"published"` (se solicitado).
2. Produza as 3 traduções (`pt-BR`, `fr-CA` do Québec, `en`), cada uma com:
   - `title` (máx. 200 chars)
   - `summary` (1–2 frases objetivas, máx. 500 chars)
   - `content` (Markdown completo)
3. Apresente um preview claro das 3 versões e dos metadados.
4. **PARE** e pergunte: *"Aprova as versões em `fr-CA` e `en`? Quer que eu publique agora como **`draft`** (recomendado), já como **`published`**, ou prefere apenas copiar?"*

### Etapa 3 — Publicação via Script Seguro (Quando Aprovado)
Somente após o usuário confirmar a publicação:
1. Salve o JSON do post em um arquivo temporário **fora do versionamento Git** (ex.: no diretório `scratch/` da conversa atual, nunca na raiz versionada do repo).
2. Execute:
   ```powershell
   node scripts/publish-post.mjs --file "<caminho-do-json>"
   ```
   *(Se o comando precisar de acesso de rede para alcançar a VPS, execute-o fora do sandbox. Se o arquivo `.env.publish.local` ainda não existir, instrua o usuário a copiar `.env.publish.example` para `.env.publish.local` e preencher `CMS_URL`, `ADMIN_USERNAME` e `ADMIN_PASSWORD` localmente.)*
3. Informe o resultado devolvido pelo script (`id`, `slug`, `status` e link para conferir no `/admin` ou `/posts/<slug>`).
