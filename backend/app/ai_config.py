
import os

# Shared model for answer generation, query rewriting, and reranking.
# Can be overridden through the deployment environment.
OPENAI_CHAT_MODEL = (
    os.getenv("OPENAI_CHAT_MODEL", "").strip()
    or "gpt-6-luna"
)
