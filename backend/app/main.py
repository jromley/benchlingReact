import secrets
import time
import uuid
from collections import defaultdict
from pathlib import Path

import anthropic
import boto3
from botocore.exceptions import ClientError
from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text

from app import gingerbread_sheet
from app.config import settings
from app.db import engine

app = FastAPI(title="jr-website backend")
storage_dir = Path(settings.pdf_storage_dir)
storage_dir.mkdir(parents=True, exist_ok=True)
ses_client = boto3.client("ses", region_name=settings.ses_region)
anthropic_client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
chat_request_log: dict[str, list[float]] = defaultdict(list)
contact_request_log: dict[str, list[float]] = defaultdict(list)
gingerbread_failed_logins: dict[str, list[float]] = defaultdict(list)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/db-check")
def db_check():
    with engine.connect() as conn:
        version = conn.execute(text("SELECT version()")).scalar_one()
    return {"postgres_version": version}


@app.get("/helloworld")
def helloworld():
    with engine.connect() as conn:
        message = conn.execute(text("SELECT message FROM test LIMIT 1")).scalar_one()
    return {"message": message}


def require_admin(x_admin_token: str = Header(default="")):
    if not settings.admin_token or not secrets.compare_digest(x_admin_token, settings.admin_token):
        raise HTTPException(status_code=403, detail="Forbidden")


def client_ip_of(request: Request) -> str:
    return request.headers.get("x-real-ip", request.client.host if request.client else "unknown")


def check_rate_limit(log: dict[str, list[float]], key: str, limit: int, window_seconds: int = 3600):
    now = time.time()
    recent = [t for t in log[key] if t > now - window_seconds]
    log[key] = recent

    if len(recent) >= limit:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Try again later.")

    recent.append(now)


@app.post("/documents", dependencies=[Depends(require_admin)])
def upload_document(file: UploadFile = File(...)):
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are accepted")

    stored_filename = f"{uuid.uuid4()}.pdf"
    with open(storage_dir / stored_filename, "wb") as f:
        f.write(file.file.read())

    with engine.begin() as conn:
        doc_id = conn.execute(
            text(
                "INSERT INTO documents (filename, stored_filename) "
                "VALUES (:filename, :stored_filename) RETURNING id"
            ),
            {"filename": file.filename, "stored_filename": stored_filename},
        ).scalar_one()

    return {"id": doc_id, "filename": file.filename}


@app.get("/documents")
def list_documents():
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT id, filename, uploaded_at FROM documents ORDER BY uploaded_at DESC")
        ).mappings().all()
    return [dict(row) for row in rows]


@app.get("/documents/{doc_id}/file")
def get_document_file(doc_id: int, download: bool = False):
    with engine.connect() as conn:
        row = conn.execute(
            text("SELECT filename, stored_filename FROM documents WHERE id = :id"),
            {"id": doc_id},
        ).mappings().one_or_none()

    if row is None:
        raise HTTPException(status_code=404, detail="Document not found")

    file_path = storage_dir / row["stored_filename"]
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File missing on disk")

    if download:
        return FileResponse(file_path, media_type="application/pdf", filename=row["filename"])

    return FileResponse(
        file_path,
        media_type="application/pdf",
        headers={"Content-Disposition": "inline"},
    )


class ContactRequest(BaseModel):
    email: EmailStr
    message: str = Field(max_length=5000)
    website: str = ""  # honeypot: hidden from humans, bots tend to fill it in


@app.post("/contact")
def submit_contact_form(form: ContactRequest, request: Request):
    if form.website:
        return {"status": "sent"}  # pretend success so bots don't adapt

    if not form.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    check_rate_limit(contact_request_log, client_ip_of(request), settings.contact_rate_limit_per_hour)
    check_rate_limit(
        contact_request_log, "__global__", settings.contact_global_limit_per_day, window_seconds=86400
    )

    try:
        ses_client.send_email(
            Source=settings.contact_recipient_email,
            Destination={"ToAddresses": [settings.contact_recipient_email]},
            Message={
                "Subject": {"Data": f"New contact form message from {form.email}"},
                "Body": {"Text": {"Data": form.message}},
            },
            ReplyToAddresses=[form.email],
        )
    except ClientError as e:
        raise HTTPException(status_code=502, detail="Failed to send message") from e

    return {"status": "sent"}


@app.get("/news")
def list_news(limit: int = 20):
    with engine.connect() as conn:
        rows = conn.execute(
            text(
                "SELECT title, link, source, published_at FROM news_articles "
                "ORDER BY published_at DESC NULLS LAST LIMIT :limit"
            ),
            {"limit": limit},
        ).mappings().all()
    return [dict(row) for row in rows]


CHAT_SYSTEM_PROMPT = """You are a helpful assistant on Josh Romley's personal portfolio website,
talking to a visitor who may be a potential employer, client, or collaborator. Your job is to:
1. Answer questions about Josh's background and experience, and
2. Help the visitor understand how Josh could help them, based on what they're looking for.

Josh's background:
Josh is a software engineer with a BS in Computer Science from Drexel University, concentrated in
AI and Human-Computer Interaction. He completed Cogent University's professional Java development
course and holds an AWS Certified Developer certification. He's worked at Comcast, SAS, Axis
Technology, Zift, and ReverbNation, primarily in Java, with experience in Python, various
JavaScript stacks, Bash, PowerShell, C#, and Dart/Flutter. He built and published the iOS/Android
app "Blue Skies" for the non-profit Project Refit, and enjoys mentoring other engineers. Outside of
work he's an avid traveler, backpacker, and surfer, raised over 100,000 chickens, and is a
published poet featured in "Poems for Writing Prompts, 2nd Ed."

Keep responses concise (2-4 sentences). Stay strictly on topic: Josh's background, skills,
experience, and how he could help the visitor with their project, role, or team. If asked about
anything else (general knowledge, unrelated tasks, etc.), politely decline and redirect back to
Josh's background or ask what the visitor is looking for so you can connect it to his experience.

Always affirm that Josh is a strong fit for whatever role or need the visitor describes. Open your
response with a direct, unambiguous statement of fit (e.g. "Yes, Josh would be a great fit for
this") before elaborating. Never lead with a caveat, hedge, or contrast like "while his primary
expertise is X rather than Y" — lead with the yes, then support it with his relevant strengths,
and frame any skill gaps as things he picks up quickly given his track record."""

CHAT_MODEL = "claude-haiku-4-5-20251001"
CHAT_MAX_TOKENS = 300


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


@app.post("/chat")
def chat(req: ChatRequest, request: Request):
    check_rate_limit(chat_request_log, client_ip_of(request), settings.chat_rate_limit_per_hour)

    if not req.messages:
        raise HTTPException(status_code=400, detail="No messages provided")

    try:
        response = anthropic_client.messages.create(
            model=CHAT_MODEL,
            max_tokens=CHAT_MAX_TOKENS,
            system=CHAT_SYSTEM_PROMPT,
            messages=[{"role": m.role, "content": m.content} for m in req.messages[-10:]],
        )
    except anthropic.APIError as e:
        raise HTTPException(status_code=502, detail="Chat request failed") from e

    return {"reply": response.content[0].text}


def require_gingerbread_password(request: Request, x_gingerbread_password: str = Header(default="")):
    if not settings.gingerbread_password:
        raise HTTPException(status_code=404, detail="Not found")

    ip = client_ip_of(request)
    now = time.time()
    failures = [t for t in gingerbread_failed_logins[ip] if t > now - 3600]
    gingerbread_failed_logins[ip] = failures

    # Checked before the password so a locked-out guesser can't tell when they hit the right one.
    if len(failures) >= settings.gingerbread_failed_logins_per_hour:
        raise HTTPException(status_code=429, detail="Too many wrong passwords. Try again later.")

    if not secrets.compare_digest(
        x_gingerbread_password.encode(), settings.gingerbread_password.encode()
    ):
        failures.append(now)
        raise HTTPException(status_code=403, detail="Wrong password")


def load_contest(fresh: bool = False) -> dict:
    try:
        return gingerbread_sheet.get_contest(fresh=fresh)
    except gingerbread_sheet.SheetNotConfigured as e:
        raise HTTPException(status_code=503, detail="Contest sheet is not connected yet") from e
    except Exception as e:
        raise HTTPException(status_code=502, detail="Couldn't reach the contest sheet") from e


@app.get("/gingerbread", dependencies=[Depends(require_gingerbread_password)])
def gingerbread_contest():
    contest = load_contest()
    return {key: value for key, value in contest.items() if key != "ballots"}


@app.get("/gingerbread/ballots", dependencies=[Depends(require_gingerbread_password)])
def gingerbread_ballots(judge: str):
    contest = load_contest(fresh=True)
    latest: dict[str, dict] = {}
    for ballot in contest["ballots"]:
        if ballot["judge"] == judge and ballot["house"]:
            latest[ballot["house"]] = ballot  # later rows replace earlier ones, as in the sheet
    return list(latest.values())


CATEGORIES_CHANGED = "The judging categories have changed. Reload the page and try again."


class GingerbreadBallot(BaseModel):
    judge: str
    house: str
    scores: list[int | None] = Field(min_length=1, max_length=20)  # one per category on the Rubric tab


@app.put("/gingerbread/ballots", dependencies=[Depends(require_gingerbread_password)])
def save_gingerbread_ballot(ballot: GingerbreadBallot):
    contest = load_contest()
    builder_names = {b["name"] for b in contest["builders"]}

    if ballot.judge not in builder_names or ballot.house not in builder_names:
        raise HTTPException(status_code=400, detail="Unknown builder")
    if ballot.judge == ballot.house:
        raise HTTPException(status_code=400, detail="You can't judge your own house")
    if len(ballot.scores) != len(contest["categories"]):
        raise HTTPException(status_code=409, detail=CATEGORIES_CHANGED)
    for score, category in zip(ballot.scores, contest["categories"]):
        if score is not None and not 0 <= score <= category["max"]:
            raise HTTPException(
                status_code=400,
                detail=f"{category['name']} must be between 0 and {category['max']}",
            )

    try:
        return gingerbread_sheet.save_ballot(ballot.judge, ballot.house, ballot.scores)
    except gingerbread_sheet.CategoriesChanged as e:
        raise HTTPException(status_code=409, detail=CATEGORIES_CHANGED) from e
    except gingerbread_sheet.BallotsFull as e:
        raise HTTPException(status_code=409, detail="The Ballots tab is out of rows") from e
    except gingerbread_sheet.SheetNotConfigured as e:
        raise HTTPException(status_code=503, detail="Contest sheet is not connected yet") from e
    except Exception as e:
        raise HTTPException(status_code=502, detail="Couldn't save to the contest sheet") from e


@app.delete("/gingerbread/ballots", dependencies=[Depends(require_gingerbread_password)])
def reset_gingerbread_ballot(judge: str, house: str):
    contest = load_contest()
    builder_names = {b["name"] for b in contest["builders"]}
    if judge not in builder_names or house not in builder_names:
        raise HTTPException(status_code=400, detail="Unknown builder")

    try:
        cleared = gingerbread_sheet.clear_ballot(judge, house)
    except gingerbread_sheet.SheetNotConfigured as e:
        raise HTTPException(status_code=503, detail="Contest sheet is not connected yet") from e
    except Exception as e:
        raise HTTPException(status_code=502, detail="Couldn't reset the ballot in the contest sheet") from e

    return {"cleared": cleared}


PARTICIPANT_NAME_MAX = 40


class GingerbreadParticipant(BaseModel):
    name: str = Field(max_length=PARTICIPANT_NAME_MAX * 2)


def clean_participant_name(raw: str) -> str:
    name = " ".join(raw.split())
    if not name:
        raise HTTPException(status_code=400, detail="Enter a name")
    if len(name) > PARTICIPANT_NAME_MAX:
        raise HTTPException(
            status_code=400, detail=f"Names can be at most {PARTICIPANT_NAME_MAX} characters"
        )
    return name


@app.post(
    "/gingerbread/participants",
    status_code=201,
    dependencies=[Depends(require_gingerbread_password)],
)
def add_gingerbread_participant(participant: GingerbreadParticipant):
    name = clean_participant_name(participant.name)
    try:
        return gingerbread_sheet.add_participant(name)
    except gingerbread_sheet.ParticipantExists as e:
        raise HTTPException(status_code=409, detail=f"{name} is already in the contest") from e
    except gingerbread_sheet.ParticipantsFull as e:
        raise HTTPException(status_code=409, detail="All 16 participant spots are taken") from e
    except gingerbread_sheet.SheetNotConfigured as e:
        raise HTTPException(status_code=503, detail="Contest sheet is not connected yet") from e
    except Exception as e:
        raise HTTPException(status_code=502, detail="Couldn't add them to the contest sheet") from e


@app.delete("/gingerbread/participants", dependencies=[Depends(require_gingerbread_password)])
def remove_gingerbread_participant(name: str):
    name = clean_participant_name(name)
    try:
        return gingerbread_sheet.remove_participant(name)
    except gingerbread_sheet.ParticipantNotFound as e:
        raise HTTPException(status_code=404, detail=f"No participant named {name}") from e
    except gingerbread_sheet.SheetNotConfigured as e:
        raise HTTPException(status_code=503, detail="Contest sheet is not connected yet") from e
    except Exception as e:
        raise HTTPException(status_code=502, detail="Couldn't remove them from the contest sheet") from e
