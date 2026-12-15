# Medmall Botanical Discovery Lab

Create a clean, high-tech scientific web application called "Medmall".
Tagline: "Decoding traditional botanical knowledge into modern pharmaceutical discoveries."

Visual Styling & Colors:
- Dark clinical aesthetic.
- Background: Very deep charcoal/black (#0B0F17).
- Card surfaces: Dark slate navy (#151D2A).
- Text: Crisp white and subtle light grey.
- Primary Accent (Plants): Vibrant botanical emerald green (#10B981).
- Secondary Accent (Molecules/Chemicals): Electric cyan (#06B6D4).
- Warning/Historical Paper Accent: Warm amber (#F59E0B).

Top Navigation Bar:
- Left: Logo with the name "Medmall" and a subtle glowing green leaf/molecule icon.
- Center Tabs: 
  1. "Document Decoder"
  2. "Knowledge Graph"
  3. "Drug Lead Search"
  4. "Benchmark (Prove It)"
- Right: A badge showing "HydraDB Active" (with a green pulse dot) and an "Upload Document" button.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f0dbaa57-59d7-495a-a385-ec82f48f6fce).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

### Local HydraDB

Start Docker Desktop in Linux container mode. Run these PowerShell commands from
the repository root to initialize local storage and start HydraDB.

```powershell
New-Item -ItemType Directory -Force .hydradb/store | Out-Null
if (-not (Test-Path .hydradb/auth-token)) {
    [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N') |
        Set-Content -Encoding ascii -NoNewline .hydradb/auth-token
}
docker compose up -d
docker compose ps
```

Once the container starts, check both HTTP endpoints and the Bolt listener.

```powershell
curl.exe -fsS http://127.0.0.1:7474/healthz
curl.exe -fsS http://127.0.0.1:9090/readyz
Test-NetConnection 127.0.0.1 -Port 7687 -InformationLevel Quiet
```

Bolt clients can use `neo4j://127.0.0.1:7687`, any nonempty username, and the
contents of `.hydradb/auth-token` as the password. Data persists in
`.hydradb/store`. On Linux hosts, set ownership of the store and token to UID
10001 and set the token permissions to `0600` before starting the container.
See the [HydraDB Docker guide](https://github.com/hydra-db/hydradb#run-with-docker).

### Python backend

From the repository root on Windows, create the environment and install the backend.

```powershell
python -m venv backend/.venv
& backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
& backend/.venv/Scripts/python.exe backend/main.py
```

The server binds to loopback on port 8000 by default. If the extraction provider
key is blank, the backend uses local rules. It accepts explicit sentences such
as `Citrullus lanatus contains the compound citrulline.` and
`Compound from Genus species inhibits target.` It preserves the source sentence
as evidence and still looks up species and compounds in GBIF and PubChem.
For model-based extraction, set the key in the ignored `backend/.env`.
For an OpenAI-compatible provider, set
`OPENAI_BASE_URL` and `OPENAI_MODEL` for that provider. Document ingestion sends
the submitted text to the configured provider. HydraDB credentials default to
the Compose token file.

Open [API documentation](http://127.0.0.1:8000/docs) to submit a document,
inspect the graph, or search its stored relationships. The
[/api/health endpoint](http://127.0.0.1:8000/api/health) returns HTTP 503 when the
Bolt connection is unavailable.

### Frontend

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
