import hashlib
import json
import re
from itertools import islice, zip_longest


def fact_id(kind, *values):
    digest = hashlib.sha256(json.dumps(values, ensure_ascii=False).encode()).hexdigest()
    return f"{kind}:{digest}"


def index_documents(graph, item_id, subject, candidates, chunks):
    # The public candidate list is available to both systems. Edges represent
    # mentions in the source text and carry no gold answer or interaction label.
    corpus_id = fact_id("corpus", item_id, subject, candidates, chunks)
    names = {name.casefold(): name for name in [*candidates, subject]}
    drug_ids = {key: fact_id("drug", corpus_id, key) for key in names}
    entities = [{"id": drug_ids[key], "type": "Drug", "name": f"{drug_ids[key]} {name}"}
                for key, name in names.items()]
    expressions = {
        key: re.compile(r"(?<!\w)" + re.escape(name) + r"(?!\w)", re.IGNORECASE)
        for key, name in names.items()
    }
    relations = []
    chunk_positions = {}
    for index, chunk in enumerate(chunks):
        chunk_id = fact_id("passage", corpus_id, index)
        chunk_positions[chunk_id] = index
        entities.append({"id": chunk_id, "type": "Passage", "name": chunk_id})
        for key, pattern in expressions.items():
            if pattern.search(chunk):
                relations.append({"from_entity": drug_ids[key], "to_entity": chunk_id, "type": "MENTIONED_IN"})
    graph.insert.facts({"entities": entities, "relations": relations})
    return drug_ids[subject.casefold()], chunk_positions


def retrieve(graph, seed_id, chunk_positions, chunks, top_k):
    walk = graph.neighbors(seed_id, depth=4, types=["MENTIONED_IN"], limit=len(chunk_positions) * 2 + 100)
    passages = sorted(
        (neighbor.distance, chunk_positions[neighbor.entity.id])
        for neighbor in walk.neighbors
        if neighbor.entity.id in chunk_positions
    )
    by_depth = {}
    for passage in passages:
        by_depth.setdefault(passage[0], []).append(passage)
    # Reserve room for evidence beyond the seed document without favoring a gold candidate.
    interleaved = (passage for row in zip_longest(*by_depth.values()) for passage in row
                   if passage is not None)
    chosen = list(islice(interleaved, top_k))
    return [chunks[index] for _, index in chosen], [distance for distance, _ in chosen]
