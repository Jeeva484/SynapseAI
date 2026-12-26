import unittest
from unittest.mock import AsyncMock, patch

from app.services.ai_provider import AIProviderError, ollama_model_available, stream_chat_completion


class AIProviderTests(unittest.IsolatedAsyncioTestCase):
    def test_latest_model_tag_matches_normalized_ollama_model(self):
        self.assertTrue(ollama_model_available("llama3.2:latest", ["llama3.2"]))
        self.assertFalse(ollama_model_available("llama3.2:3b", ["llama3.2"]))

    async def test_openai_requires_explicit_key(self):
        with self.assertRaisesRegex(AIProviderError, "no OpenAI API key"):
            [
                token async for token in stream_chat_completion(
                    messages=[],
                    provider="openai",
                    model="gpt-4o-mini",
                    temperature=0.3,
                )
            ]

    async def test_unavailable_ollama_model_does_not_fall_back(self):
        with patch("app.services.ai_provider.ollama_models", AsyncMock(return_value=[])):
            with self.assertRaisesRegex(AIProviderError, "not installed"):
                [
                    token async for token in stream_chat_completion(
                        messages=[],
                        provider="ollama",
                        model="missing-model",
                        temperature=0.3,
                    )
                ]


if __name__ == "__main__":
    unittest.main()
