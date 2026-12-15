import hashlib
import logging
import os
import re
from contextlib import asynccontextmanager
from itertools import islice
from pathlib import Path
from typing import Annotated

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from neo4j import GraphDatabase
from neo4j.exceptions import DriverError, Neo4jError
from pydantic import BaseModel, Field, StringConstraints
from selfgraph import HydraDBStore, SyncSelfGraph
from selfgraph.errors import StoreError

from extraction import Name, extract, resolve_compound, resolve_species


BACKEND = Path(__file__).resolve().parent
load_dotenv(BACKEND / ".env")
DEFAULT_BOLT_URL = "bolt://127.0.0.1:7687"
DB_ERRORS = (DriverError, Neo4jError, StoreError, OSError)
COLORS = {
    "document": "#F59E0B",
    "plant": "#10B981",
    "compound": "#06B6D4",
    "target": "#A855F7",
}
logger = logging.getLogger(__name__)


def bolt_credentials():
    password = os.getenv("HYDRADB_PASSWORD")
    token_file = BACKEND.parent / ".hydradb" / "auth-token"
    if not password and token_file.is_file():
        password = token_file.read_text(encoding="ascii").strip()
    if not password:
        raise HTTPException(503, "HydraDB credentials are not configured.")
    return os.getenv("HYDRADB_BOLT_URL", DEFAULT_BOLT_URL), (
        os.getenv("HYDRADB_USER", "neo4j"),
        password,
    )


@asynccontextmanager
async def lifespan(app):
    app.state.graph = None
    try:
        url, auth = bolt_credentials()
        app.state.graph = SyncSelfGraph(
            store=HydraDBStore(url, auth=auth, connection_timeout=3),
            namespace="medmall",
            resolver="exact",
        )
    except HTTPException:
        logger.info("HydraDB credentials are not configured.")
    try:
        yield
    finally:
        if app.state.graph is not None:
            app.state.graph.close()


app = FastAPI(title="Medmall Core Graph API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(?:localhost|127\.0\.0\.1):(?:3000|5173|8080)",
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


class IngestRequest(BaseModel):
    title: Name
    year: int
    region: Name
    text_content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=24000)]


class QueryRequest(BaseModel):
    prompt: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
    limit: int = Field(default=5, ge=1, le=20)


def graph_for(request: Request):
    if request.app.state.graph is None:
        raise HTTPException(503, "HydraDB credentials are not configured.")
    return request.app.state.graph


def check_bolt():
    url, auth = bolt_credentials()
    with GraphDatabase.driver(url, auth=auth, connection_timeout=3) as driver:
        driver.verify_connectivity()


@app.get("/api/health")
def health():
    extraction_configured = bool(os.getenv("OPENAI_API_KEY"))
    try:
        check_bolt()
    except (HTTPException, *DB_ERRORS):
        return JSONResponse(
            status_code=503,
            content={"status": "unavailable", "engine": "HydraDB Bolt", "extraction_configured": extraction_configured},
        )
    return {"status": "ok", "engine": "HydraDB Bolt", "extraction_configured": extraction_configured}


class BenchmarkMetrics(BaseModel):
    accuracy_pct: float = Field(ge=0, le=100, allow_inf_nan=False)
    mean_query_ms: float = Field(ge=0, allow_inf_nan=False)
    mean_index_ms: float = Field(ge=0, allow_inf_nan=False)
    mean_api_usd: float = Field(ge=0, allow_inf_nan=False)


class BenchmarkSummary(BaseModel):
    vector: BenchmarkMetrics
    graph: BenchmarkMetrics


class BenchmarkReport(BaseModel):
    split: str
    model: str
    evaluated: int = Field(gt=0)
    size: int = Field(gt=0)
    smoke_run: bool
    summary: BenchmarkSummary


@app.get("/api/benchmark")
def benchmark_report():
    data_dir = BACKEND.parent / "benchmarks" / "data"
    report_path = data_dir / "results.json"
    blockers = []
    try:
        report = BenchmarkReport.model_validate_json(report_path.read_bytes())
        if report.evaluated > report.size or report.smoke_run != (report.evaluated < report.size):
            raise ValueError("Inconsistent benchmark run size")
        return {"report": report, "blockers": []}
    except FileNotFoundError:
        pass
    except (OSError, ValueError):
        blockers.append("The saved benchmark report is unreadable or invalid. Run make eval to regenerate it.")

    if not (data_dir / "medhop_dev.json").is_file():
        blockers.append("The MedHop development split is missing. Run make benchmark-data to download it.")
    if not os.getenv("OPENAI_API_KEY", "").strip():
        blockers.append("The OpenAI API key is not configured.")
    try:
        check_bolt()
    except HTTPException as error:
        blockers.append(str(error.detail))
    except DB_ERRORS:
        blockers.append("HydraDB Bolt is unreachable. Start HydraDB and check the connection.")

    return {"report": None, "blockers": blockers}


def fact_id(kind: str, value: str) -> str:
    return f"{kind.lower()}:{hashlib.sha256(value.encode()).hexdigest()}"


def build_facts(payload: IngestRequest, mentions: list):
    document_id = fact_id("Document", payload.model_dump_json())
    entities = {}
    relations = {}

    def add_entity(kind, identity, name, properties):
        entity_id = fact_id(kind, identity)
        entities[entity_id] = {"id": entity_id, "type": kind, "name": name, "properties": properties}
        return entity_id

    def link(source, relation, target, excerpt):
        edge = relations.setdefault((source, relation, target), {
            "from_entity": source, "type": relation, "to_entity": target, "evidence": [],
        })
        evidence = {"source_id": document_id, "quote": excerpt}
        if evidence not in edge["evidence"]:
            edge["evidence"].append(evidence)

    entities[document_id] = {
        "id": document_id,
        "name": payload.title,
        "type": "Document",
        "properties": {"year": payload.year, "region": payload.region},
    }
    species_cache = {}
    compound_cache = {}
    for mention in mentions:
        if mention.plant not in species_cache:
            species_cache[mention.plant] = resolve_species(mention.plant)
        plant = species_cache[mention.plant]
        plant_key = plant.get("gbif_key") if plant["gbif_match"] == "EXACT" else None
        plant_id = add_entity("Plant", f"gbif:{plant_key}" if plant_key else mention.plant.casefold(),
                              plant["name"] if plant_key else mention.plant, plant)
        link(document_id, "RECORDS", plant_id, mention.quote)

        if mention.compound:
            if mention.compound not in compound_cache:
                compound_cache[mention.compound] = resolve_compound(mention.compound)
            compound = compound_cache[mention.compound]
            cid = compound.get("cid")
            compound_id = add_entity("Compound", f"pubchem:{cid}" if cid else mention.compound.casefold(),
                                     mention.compound, compound)
            link(plant_id, "REPORTED_CONTAINS", compound_id, mention.quote)
            if mention.target:
                target_id = add_entity("Target", mention.target.casefold(), mention.target, {})
                link(compound_id, "REPORTED_TARGETS", target_id, mention.quote)

    return document_id, {"entities": list(entities.values()), "relations": list(relations.values())}


def unavailable(error):
    logger.warning("HydraDB operation failed (%s)", type(error).__name__)
    return HTTPException(503, "HydraDB operation failed. Check the Bolt service and credentials.")


@app.post("/api/ingest")
def ingest(payload: IngestRequest, request: Request):
    authorization = request.headers.get("Authorization")
    reviewer_key = None
    if authorization is not None:
        scheme, _, supplied_key = authorization.partition(" ")
        reviewer_key = supplied_key.strip()
        if scheme.lower() != "bearer" or not reviewer_key or len(reviewer_key) > 512 or any(
            character.isspace() for character in reviewer_key
        ):
            raise HTTPException(400, "Enter a valid OpenAI API key or leave the field blank.")
    graph = graph_for(request)
    try:
        check_bolt()
    except DB_ERRORS as error:
        raise unavailable(error) from None
    document_id, facts = build_facts(payload, extract(payload.text_content, reviewer_key=reviewer_key))
    try:
        graph.insert.facts(facts, source_id=document_id)
    except DB_ERRORS as error:
        raise unavailable(error) from None
    return {
        "status": "Committed to HydraDB",
        "document_id": document_id,
        "entities": len(facts["entities"]),
        "relations": len(facts["relations"]),
        "nodes": [
            {"id": entity["id"], "label": entity["name"], "type": entity["type"].lower(),
             "properties": entity["properties"]}
            for entity in facts["entities"]
        ],
        "edges": [
            {"source": relation["from_entity"], "target": relation["to_entity"], "label": relation["type"]}
            for relation in facts["relations"]
        ],
    }


def graph_view(entities, relations):
    nodes = [
        {"id": e.id, "label": e.name, "type": e.type.lower(), "color": COLORS[e.type.lower()],
         "properties": e.properties}
        for e in entities if e.type.lower() in COLORS
    ]
    ids = {node["id"] for node in nodes}
    edges = [
        {"source": r.from_entity, "target": r.to_entity, "label": r.type}
        for r in relations if r.from_entity in ids and r.to_entity in ids
    ]
    return {"nodes": nodes, "edges": edges}


@app.get("/api/graph")
def get_graph(request: Request):
    graph = graph_for(request)
    try:
        return graph_view(
            list(islice(graph.entities.iterate(), 500)),
            islice(graph.relations.iterate(), 1500),
        )
    except DB_ERRORS as error:
        raise unavailable(error) from None


@app.post("/api/search")
def search(payload: QueryRequest, request: Request):
    graph = graph_for(request)
    try:
        result = graph.retrieve(payload.prompt, depth=3, k=payload.limit, max_nodes=100)
        match = find_traversal(graph, result)
    except DB_ERRORS as error:
        raise unavailable(error) from None
    return {
        "query": payload.prompt,
        **graph_view(result.subgraph.entities, result.subgraph.relations),
        "context": result.context,
        "truncated": result.truncated,
        **match,
    }


def find_traversal(graph, result):
    entities = {entity.id: entity for entity in result.subgraph.entities}
    outgoing = {}
    for relation in result.subgraph.relations:
        if relation.from_entity in entities and relation.to_entity in entities:
            outgoing.setdefault((relation.from_entity, relation.type), []).append(relation)

    evidence_cache = {}

    def cited_path(relation, document, plant, compound, target=None):
        if relation.id not in evidence_cache:
            page = graph.relations.evidence(relation.id, limit=100)
            evidence_cache[relation.id] = {
                evidence.source_id: evidence for evidence in page.items if evidence.quote
            }
        evidence = evidence_cache[relation.id].get(document.id)
        if not evidence:
            return None
        path = (document, plant, compound, target) if target else (document, plant, compound)
        return {
            "path": [{"type": node.type, "name": node.name} for node in path],
            "source": document.name,
            "provenance_quote": evidence.quote,
            "confidence_score": evidence.confidence,
            "smiles": compound.properties.get("smiles"),
            "cid": compound.properties.get("cid"),
        }

    matched_two_hop = None
    fallback = None
    for document in entities.values():
        if document.type.lower() != "document":
            continue
        for record in outgoing.get((document.id, "RECORDS"), []):
            plant = entities[record.to_entity]
            for contains in outgoing.get((plant.id, "REPORTED_CONTAINS"), []):
                compound = entities[contains.to_entity]
                direct_match = any(
                    re.search(r"(?<!\w)" + re.escape(node.name) + r"(?!\w)", result.query, re.IGNORECASE)
                    for node in (plant, compound)
                )
                for targets in outgoing.get((compound.id, "REPORTED_TARGETS"), []):
                    match = cited_path(targets, document, plant, compound, entities[targets.to_entity])
                    if direct_match and match:
                        return match
                    fallback = fallback or match
                if direct_match and matched_two_hop is None:
                    matched_two_hop = cited_path(contains, document, plant, compound)
    return matched_two_hop or fallback or {"path": []}


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=int(os.getenv("PORT", "8000")))
