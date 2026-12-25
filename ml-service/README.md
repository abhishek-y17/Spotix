# Spotix photo classifier

A small FastAPI service that sends a photo to an OpenAI vision model through the
OpenAI API and returns a draft civic report. It powers "Fill with AI".

## Run it

```bash
python -m venv .venv
source .venv/bin/activate     # Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env          # then set OPENAI_API_KEY
uvicorn app.main:app --reload --port 8000
```

## Try it

```bash
curl -F "image=@../frontend/public/seed/pothole/pothole_4.jpg;type=image/jpeg" \
  http://localhost:8000/classify
```

The reply contains `issueType`, `severity`, `confidence`, `title`, `description`,
`suggestedDepartment` and `needsManualReview`.

- `issueType` is `POTHOLE`, `GARBAGE`, `SEWAGE`, `DRAINAGE`, `FOOTPATH` or `OTHER`.
- `suggestedDepartment` is a label for the citizen. Nothing is sent to a
  department.
- If the key is missing, the API fails or the photo is unclear, the reply asks for
  manual review instead of returning an error.

`GET /health` reports the model in use.

## Settings

| Variable | Meaning |
|---|---|
| `OPENAI_API_KEY` | Required for classification. Keep it on the server |
| `OPENAI_MODEL` | Optional. Defaults to `gpt-5.4-nano` |

The browser never calls OpenAI directly, and the citizen reviews every draft
before submitting it.
