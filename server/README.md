# Servidor de Agendamento — Mariana Martins

Backend local em Node.js que expõe a API de agendamento consumida pela landing page e dispara duas automações a cada novo agendamento:

1. **Baileys**: envia mensagem no WhatsApp da Mariana com os dados do agendamento.
2. **Google Sheets**: adiciona uma linha na planilha de controle.

> Esta é a versão MVP rodando local. Para produção, migrar para Render/Railway/VPS (ver plano).

---

## 1. Pré-requisitos

- **Node.js 18+** instalado ([download](https://nodejs.org/)).
- Celular da Mariana com WhatsApp para escanear o QR code na primeira execução.
- Conta Google para criar Service Account + planilha.

---

## 2. Instalação

```bash
cd server
npm install
cp .env.example .env
```

Edite o `.env` se precisar mudar a porta ou origens permitidas.

---

## 3. Configurar Google Sheets

1. Acesse <https://console.cloud.google.com/> e crie um projeto novo (ex: `mariana-agendamento`).
2. No projeto, vá em **APIs & Services → Library**, procure por **Google Sheets API** e clique em **Enable**.
3. Vá em **APIs & Services → Credentials → Create Credentials → Service account**.
   - Nome: `mariana-scheduler`.
   - Role: pode deixar em branco.
   - Concluir a criação.
4. Clique na service account recém-criada → aba **Keys → Add Key → Create new key → JSON**.
5. Salve o arquivo baixado como `server/google-key.json` (já está no `.gitignore`).
6. Copie o **email** da service account (algo como `mariana-scheduler@projeto.iam.gserviceaccount.com`).
7. Crie uma planilha nova no Google Drive com o nome que quiser.
8. Dentro da planilha, renomeie a primeira aba para `Agendamentos` (ou o nome que colocar em `GOOGLE_SHEET_TAB`).
9. Clique em **Compartilhar** na planilha e cole o email da service account, dando permissão de **Editor**.
10. Copie o **ID da planilha** da URL:
    `https://docs.google.com/spreadsheets/d/`**`<ESSE_AQUI>`**`/edit`.
11. Abra `server/config.json` e cole esse ID no campo `googleSheetId`.

Opcional — cabeçalho: adicione manualmente a primeira linha na aba para facilitar leitura:
`Timestamp | Nome | Telefone | Serviço | Data | Horário`.

---

## 4. Configurar a agenda semanal

Edite `server/config.json`:

- `weeklySchedule`: chaves `0–6` = domingo–sábado (padrão JS). Use `null` para dias sem atendimento.
- `slotDurationMinutes`: duração de cada slot (padrão 60).
- `blockedDates`: lista de datas `YYYY-MM-DD` a bloquear (férias, feriado).
- `marianaWhatsappE164`: número da Mariana no formato E.164 sem `+` (ex: `5561981013733`).

---

## 5. Rodar o servidor

```bash
npm run dev
```

- Na **primeira execução**, um QR code vai aparecer no terminal.
- No celular da Mariana: WhatsApp → Configurações → Aparelhos conectados → Conectar um aparelho → escanear o QR.
- Após `connection open` aparecer nos logs, a sessão fica salva em `server/auth/` e reconecta sozinha nas próximas execuções.

O servidor ouve por padrão em `http://localhost:3001`.

---

## 6. Testar

Em outro terminal (ou usando Live Server do VS Code), sirva a landing page e abra no navegador:

```bash
# Na raiz do projeto, NÃO dentro de server/
npx serve .
```

Clique em **"Agendar online"** na seção de contato.

---

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/availability?year=2026&month=4` | Retorna os slots livres do mês |
| `POST` | `/api/bookings` | Cria um agendamento |
| `GET` | `/api/health` | Healthcheck |

### POST /api/bookings — body

```json
{
  "clientName": "Fulana",
  "clientPhone": "+5561999999999",
  "serviceDescription": "Design de sobrancelha",
  "date": "2026-04-25",
  "time": "14:00"
}
```
