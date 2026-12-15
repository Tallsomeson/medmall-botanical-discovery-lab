from math import sqrt

EMBEDDING_MODEL = "text-embedding-3-small"


def unit_vector(values):
    length = sqrt(sum(value * value for value in values))
    if not length:
        raise ValueError("Embedding provider returned a zero vector")
    return [value / length for value in values]


def embed(client, texts):
    response = client.post("embeddings", {"model": EMBEDDING_MODEL, "input": texts})
    rows = sorted(response["data"], key=lambda row: row["index"])
    if [row["index"] for row in rows] != list(range(len(texts))):
        raise ValueError("Embedding provider returned incomplete results")
    return [unit_vector(row["embedding"]) for row in rows], response["usage"]["total_tokens"]


def index_documents(client, chunks):
    vectors = []
    tokens = 0
    for start in range(0, len(chunks), 64):
        batch, used = embed(client, chunks[start:start + 64])
        vectors.extend(batch)
        tokens += used
    return vectors, tokens


def retrieve(client, question, chunks, vectors, top_k):
    (query_vector,), tokens = embed(client, [question])
    scores = [
        sum(left * right for left, right in zip(query_vector, vector, strict=True))
        for vector in vectors
    ]
    ranks = sorted(range(len(chunks)), key=lambda position: (-scores[position], position))
    return [chunks[position] for position in ranks[:top_k]], tokens
