# AI Sales Call Analyzer — Multi-Provider Intelligence Pipeline

An end-to-end sales intelligence API that processes audio recordings of sales calls through a 4-step AI pipeline: Whisper transcription → objection & sentiment extraction → rubric-based performance scoring → auto-generated follow-up emails — built with TypeScript, OpenAI Whisper, Google Gemini, and MongoDB.

## Key Features

- **Multi-Provider Architecture**: OpenAI Whisper (transcription) + Google Gemini (analysis)
- **4-Step Prompt Chain**: Audio → Transcript → Extraction → Scoring → Email
- **Objection Detection**: Categorizes objections (pricing, timing, competitor, trust) with severity
- **Weighted Scoring Rubric**: 6-category performance evaluation with configurable weights
- **Follow-Up Email Generation**: Context-aware emails referencing specific call discussion points
- **TypeScript**: Full type safety across all modules

## Tech Stack

| Technology | Purpose |
|---|---|
| TypeScript | Type-safe development |
| Express.js | HTTP server + audio upload |
| MongoDB | Calls, transcripts, analyses |
| OpenAI Whisper | Speech-to-text transcription (Step 1) |
| Google Gemini 2.5 Flash | Extraction, scoring, email generation (Steps 2-4) |
| Multer | Audio file upload (25MB max) |
| JWT | Authentication |
| Docker | Containerized deployment |

## 4-Step Pipeline

```
STEP 1 — Transcribe (OpenAI Whisper):
  Audio Upload (MP3/WAV/M4A) → Whisper API → Full text transcript

STEP 2 — Extract (Google Gemini):
  Transcript → Gemini → Call segments, objections, sentiment analysis

STEP 3 — Score (Google Gemini):
  Transcript + Extractions → Gemini → Weighted rubric scoring + feedback

STEP 4 — Email (Google Gemini):
  Context + Score + Objections → Gemini → Follow-up email with CTA
```

## Scoring Rubric

| Category | Weight |
|---|---|
| Objection Handling | 25% |
| Discovery & Needs Assessment | 20% |
| Product Presentation | 20% |
| Opening & Rapport | 15% |
| Closing Technique | 15% |
| Professionalism | 5% |

## API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login → JWT |

### Calls
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/calls` | Upload audio → transcribe |
| GET | `/api/calls` | List all calls |
| GET | `/api/calls/:id` | Get call with transcript |
| DELETE | `/api/calls/:id` | Delete call |

### Analyses
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/analyses` | Run full 4-step analysis |
| GET | `/api/analyses` | List all analyses |
| GET | `/api/analyses/:id` | Full analysis details |

## Setup

```bash
npm install
# Fill .env with OPENAI_API_KEY, GEMINI_API_KEY, and MONGODB_URI
npm run dev
```

Or with Docker:
```bash
docker-compose up
```

## Project Structure

```
src/
├── config/             # DB, Gemini, OpenAI connections
├── middlewares/         # JWT auth
├── modules/
│   ├── auth/           # User registration & login
│   ├── call/           # Audio upload, Whisper transcription
│   └── analysis/       # 3-step Gemini chain (extraction, scoring, email)
├── types/              # TypeScript interfaces
└── app.ts              # Express server entry point
```
