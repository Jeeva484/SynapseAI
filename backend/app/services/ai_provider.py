import json
import logging
from typing import Any, AsyncGenerator, Literal

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)
ProviderName = Literal["ollama", "openai"]


class AIProviderError(Exception):
    pass


def _ollama_timeout() -> httpx.Timeout:
    return httpx.Timeout(
        settings.OLLAMA_TIMEOUT_SECONDS,
        connect=settings.OLLAMA_CONNECT_TIMEOUT_SECONDS,
    )


async def ollama_models() -> list[str]:
    try:
        async with httpx.AsyncClient(timeout=_ollama_timeout()) as client:
            response = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
            response.raise_for_status()
    except httpx.TimeoutException as exc:
        raise AIProviderError("Ollama did not respond before the connection timed out.") from exc
    except httpx.ConnectError as exc:
        raise AIProviderError(
            f"Cannot connect to Ollama at {settings.OLLAMA_BASE_URL}. Start Ollama and verify the URL."
        ) from exc
    except httpx.HTTPStatusError as exc:
        raise AIProviderError(f"Ollama returned HTTP {exc.response.status_code} while listing models.") from exc

    return [
        item["name"].removesuffix(":latest")
        for item in response.json().get("models", [])
        if item.get("name")
    ]


def ollama_model_available(model: str, installed_models: list[str]) -> bool:
    return model.removesuffix(":latest") in installed_models


async def ollama_embedding(texts: list[str], purpose: Literal["document", "query"]) -> list[list[float]]:
    if not texts:
        return []
    prefix = "search_document: " if purpose == "document" else "search_query: "
    try:
        async with httpx.AsyncClient(timeout=_ollama_timeout()) as client:
            response = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/embed",
                json={
                    "model": settings.OLLAMA_EMBEDDING_MODEL,
                    "input": [f"{prefix}{text}" for text in texts],
                },
            )
            if response.status_code == 404:
                raise AIProviderError(
                    f"Ollama embedding model '{settings.OLLAMA_EMBEDDING_MODEL}' is unavailable. "
                    f"Run `ollama pull {settings.OLLAMA_EMBEDDING_MODEL}`."
                )
            response.raise_for_status()
            embeddings = response.json().get("embeddings")
            if not isinstance(embeddings, list) or len(embeddings) != len(texts):
                raise AIProviderError("Ollama returned an invalid embedding response.")
            if any(not isinstance(vector, list) or not vector for vector in embeddings):
                raise AIProviderError("Ollama returned an empty embedding.")
            dimensions = {len(vector) for vector in embeddings}
            if len(dimensions) != 1:
                raise AIProviderError("Ollama returned embeddings with inconsistent dimensions.")
            return embeddings
    except httpx.TimeoutException as exc:
        raise AIProviderError("Ollama embedding generation timed out. Retry with fewer documents.") from exc
    except httpx.ConnectError as exc:
        raise AIProviderError(
            f"Cannot connect to Ollama at {settings.OLLAMA_BASE_URL}. Start Ollama and verify the URL."
        ) from exc
    except httpx.HTTPStatusError as exc:
        raise AIProviderError(
            f"Ollama embedding request failed with HTTP {exc.response.status_code}."
        ) from exc
    except (KeyError, ValueError, json.JSONDecodeError) as exc:
        raise AIProviderError("Ollama returned an invalid embedding response.") from exc


async def stream_chat_completion(
    messages: list[dict[str, str]],
    provider: ProviderName,
    model: str,
    temperature: float,
    openai_api_key: str | None = None,
) -> AsyncGenerator[str, None]:
    if provider == "ollama":
        installed = await ollama_models()
        if not ollama_model_available(model, installed):
            raise AIProviderError(
                f"Ollama model '{model}' is not installed. Run `ollama pull {model}` and retry."
            )
        try:
            async with httpx.AsyncClient(timeout=_ollama_timeout()) as client:
                async with client.stream(
                    "POST",
                    f"{settings.OLLAMA_BASE_URL}/api/chat",
                    json={
                        "model": model,
                        "messages": messages,
                        "stream": True,
                        "options": {"temperature": temperature, "num_ctx": 4096},
                    },
                ) as response:
                    if response.status_code == 404:
                        raise AIProviderError(
                            f"Ollama model '{model}' is unavailable. Run `ollama pull {model}`."
                        )
                    response.raise_for_status()
                    async for line in response.aiter_lines():
                        if not line:
                            continue
                        try:
                            chunk = json.loads(line)
                        except json.JSONDecodeError as exc:
                            raise AIProviderError("Ollama returned an invalid streaming response.") from exc
                        token = chunk.get("message", {}).get("content", "")
                        if token:
                            yield token
                        if chunk.get("error"):
                            raise AIProviderError(f"Ollama generation failed: {chunk['error']}")
        except httpx.TimeoutException as exc:
            raise AIProviderError("Ollama generation timed out. Check the model and try again.") from exc
        except httpx.ConnectError as exc:
            raise AIProviderError(
                f"Cannot connect to Ollama at {settings.OLLAMA_BASE_URL}. Start Ollama and retry."
            ) from exc
        except httpx.HTTPStatusError as exc:
            raise AIProviderError(f"Ollama generation failed with HTTP {exc.response.status_code}.") from exc
        return

    if not openai_api_key:
        raise AIProviderError("OpenAI was selected, but no OpenAI API key is configured.")
    try:
        async with httpx.AsyncClient(timeout=_ollama_timeout()) as client:
            async with client.stream(
                "POST",
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {openai_api_key}"},
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": temperature,
                    "stream": True,
                },
            ) as response:
                if response.status_code >= 400:
                    raise AIProviderError(f"OpenAI chat request failed with HTTP {response.status_code}.")
                async for line in response.aiter_lines():
                    if not line or not line.startswith("data: "):
                        continue
                    payload = line[6:].strip()
                    if payload == "[DONE]":
                        break
                    try:
                        chunk: dict[str, Any] = json.loads(payload)
                    except json.JSONDecodeError as exc:
                        raise AIProviderError("OpenAI returned an invalid streaming response.") from exc
                    token = chunk.get("choices", [{}])[0].get("delta", {}).get("content", "")
                    if token:
                        yield token
    except httpx.TimeoutException as exc:
        raise AIProviderError("OpenAI request timed out. Retry the request.") from exc
    except httpx.ConnectError as exc:
        raise AIProviderError("Cannot connect to OpenAI. Check the network and retry.") from exc
    except httpx.HTTPStatusError as exc:
        raise AIProviderError(f"OpenAI chat request failed with HTTP {exc.response.status_code}.") from exc
