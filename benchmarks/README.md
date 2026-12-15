# MedHop benchmark

This runner uses QAngaroo v1.1 MedHop’s 342-item public development split. The
authors withheld the test labels. A run here measures development-set accuracy.
MedHop tests drug-interaction reading comprehension on biomedical abstracts.

Sources: [QAngaroo v1.1 archive](https://zenodo.org/records/6407402) (CC BY-SA
3.0) and [Welbl, Stenetorp, and Riedel, 2018](https://aclanthology.org/Q18-1021/).

## Run

Use Python 3.11 or newer with the packages in `backend/requirements.txt`.
Start the repo’s HydraDB instance and configure `OPENAI_API_KEY` in the shell
or ignored `backend/.env`. The benchmark calls OpenAI using public MedHop
abstracts. It uses the same Bolt URL and auth settings as the backend and writes
to the dedicated `medmall-benchmark` SelfGraph namespace.

```sh
make eval PYTHON=backend/.venv/bin/python
```

On Windows without Make, run the same commands from the repository root.

```powershell
python benchmarks/prepare_data.py
& backend/.venv/Scripts/python.exe benchmarks/evaluate.py
```

`make eval-check` downloads and validates the data without OpenAI or HydraDB.
`make eval ARGS="--limit 3 --output benchmarks/data/smoke.json"` runs a small
paid smoke evaluation. The first download is about 340 MB. The dataset, archive,
and default report remain local under `benchmarks/data/`.

## Comparison and reporting

- Both systems receive the same support passages, candidate list, six-passage
  budget, pinned answer model, prompt template, and decoding settings. The
  evaluator reads the gold answer after both predictions.
- Vector retrieval embeds the passages and question with
  `text-embedding-3-small` and ranks by cosine similarity. HydraDB traversal
  walks a graph of candidate-drug mentions in those same passages. An edge
  records a text mention. The model judges the retrieved evidence.
- Accuracy is exact candidate match. Query latency includes retrieval and the
  answer call. Index time is reported separately, including document embedding
  or graph insertion. The report records graph hop distances for returned
  passages.
- API cost uses the provider’s returned token counts and the rates recorded in
  the report. It includes document and query embeddings for vector retrieval,
  and answer calls for both systems. Local hosting cost is outside this metric.
  [Model and embedding pricing](https://platform.openai.com/pricing/)

The runner writes the per-question and aggregate measurements after a complete
run. HydraDB availability, network conditions, provider caching, and model
behavior can change costs and timing across runs.
