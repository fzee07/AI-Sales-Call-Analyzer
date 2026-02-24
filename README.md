# AI Sales Call Analyzer — Gemini-Powered Intelligence Pipeline

An end-to-end sales intelligence API that processes audio recordings of sales calls through a 4-step AI pipeline: Gemini transcription → objection & sentiment extraction → rubric-based performance scoring → auto-generated follow-up emails — built with TypeScript, Google Gemini, and MongoDB.

## Key Features

- **Single AI Provider**: Google Gemini handles transcription + all analysis
- **4-Step Prompt Chain**: Audio → Transcript → Extraction → Scoring → Email
- **Multilingual Support**: Hindi, Hinglish, and English transcription out of the box
- **Objection Detection**: Categorizes objections (pricing, timing, competitor, trust) with severity
- **Weighted Scoring Rubric**: 6-category performance evaluation with configurable weights
- **Follow-Up Email Generation**: Context-aware emails referencing specific call discussion points
- **TypeScript**: Full type safety across all modules

## Tech Stack

| Technology | Purpose |
|---|---|
| TypeScript | Type-safe development |
| Express.js | HTTP server + audio upload |
| MongoDB + Mongoose | Calls, transcripts, analyses |
| Google Gemini 2.5 Flash | Transcription, extraction, scoring, email (all 4 steps) |
| Multer | Audio file upload (25MB max, in-memory) |
| JWT + bcrypt | Authentication & password hashing |
| Docker | Containerized deployment |

## 4-Step Pipeline

```
STEP 1 — Transcribe (Gemini):
  Audio Upload (MP3/WAV/M4A/WebM) → Gemini (base64 inlineData) → Full text transcript

STEP 2 — Extract (Gemini):
  Transcript → Gemini → Call segments, objections, sentiment analysis

STEP 3 — Score (Gemini):
  Transcript + Extractions → Gemini → Weighted rubric scoring + feedback

STEP 4 — Email (Gemini):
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

### Auth (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Login → returns JWT token |

### Calls (Requires Auth)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/calls` | Upload audio → transcribe via Gemini |
| GET | `/api/calls` | List all calls (without transcripts) |
| GET | `/api/calls/:id` | Get call with full transcript |
| DELETE | `/api/calls/:id` | Delete a call |

### Analyses (Requires Auth)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/analyses` | Run full 3-step analysis (Steps 2-4) |
| GET | `/api/analyses` | List all analyses (summary) |
| GET | `/api/analyses/:id` | Full analysis with all details |

## Setup

```bash
npm install
```

Create a `.env` file:
```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/ai-sales-analyzer
JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key_here
```

Run the server:
```bash
npm run dev
```

Or with Docker:
```bash
docker-compose up
```

## Project Structure

```
src/
├── config/
│   ├── db.ts              # MongoDB connection
│   └── gemini.ts          # Gemini AI client + model config
├── middlewares/
│   └── auth.ts            # JWT verification middleware
├── modules/
│   ├── auth/              # User registration & login
│   │   ├── auth.routes.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   └── user.model.ts
│   ├── call/              # Audio upload & Gemini transcription (Step 1)
│   │   ├── call.routes.ts
│   │   ├── call.controller.ts
│   │   ├── call.service.ts
│   │   └── call.model.ts
│   └── analysis/          # 3-step Gemini chain: extraction, scoring, email (Steps 2-4)
│       ├── analysis.routes.ts
│       ├── analysis.controller.ts
│       ├── analysis.service.ts
│       └── analysis.model.ts
├── types/
│   └── index.ts           # All TypeScript interfaces
└── app.ts                 # Express server entry point
```
