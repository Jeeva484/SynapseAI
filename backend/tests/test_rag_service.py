from io import BytesIO
import unittest
from unittest.mock import AsyncMock, patch

from docx import Document as WordDocument

from app.services.document_parser import DocumentParseError, document_parser
from app.services.rag_service import RAGService


class DocumentParserTests(unittest.TestCase):
    def test_parses_text_and_word_documents(self):
        text = document_parser.parse_file("notes.md", b"# Findings\nImportant details.")
        self.assertIn("Important details.", text)

        buffer = BytesIO()
        document = WordDocument()
        document.add_paragraph("Word document contents")
        document.save(buffer)
        parsed = document_parser.parse_file("notes.docx", buffer.getvalue())
        self.assertIn("Word document contents", parsed)

    def test_rejects_unsupported_and_unreadable_files(self):
        with self.assertRaises(DocumentParseError):
            document_parser.parse_file("payload.exe", b"not a document")
        with self.assertRaises(DocumentParseError):
            document_parser.parse_file("notes.txt", b"\xff")


class RAGServiceTests(unittest.IsolatedAsyncioTestCase):
    async def test_chunking_bounds_chunks_and_preserves_overlap(self):
        text = " ".join(f"term{index}" for index in range(180))
        chunks = RAGService.chunk_text(text, chunk_size=100, overlap=20)
        self.assertGreater(len(chunks), 1)
        self.assertTrue(all(len(chunk) <= 100 for chunk in chunks))
        self.assertTrue(all(chunks[index] for index in range(len(chunks))))
        self.assertTrue(all(
            left[-10:] in right for left, right in zip(chunks, chunks[1:])
        ))

    async def test_no_relevant_sources_does_not_call_a_model(self):
        service = RAGService()
        service.retrieve_context = AsyncMock(return_value=[])
        with patch("app.services.rag_service.stream_chat_completion") as completion:
            events = [
                event async for event in service.stream_rag_chat(
                    query="What is the answer?",
                    chat_history=[],
                    user_id="test-user",
                    provider="ollama",
                    model="llama3.2",
                )
            ]
        self.assertEqual(events[0], {"type": "sources", "data": []})
        self.assertIn("couldn't find relevant information", events[1]["data"])
        completion.assert_not_called()

    async def test_relevant_sources_are_sent_to_the_provider(self):
        service = RAGService()
        service.retrieve_context = AsyncMock(return_value=[{
            "text": "The trial enrolled 40 participants.",
            "score": 0.8,
            "filename": "study.txt",
            "document_id": "document-1",
        }])

        async def fake_completion(**kwargs):
            self.assertIn("[Source: study.txt]", kwargs["messages"][0]["content"])
            yield "The trial enrolled 40 participants [Source: study.txt]."

        with patch("app.services.rag_service.stream_chat_completion", fake_completion):
            events = [
                event async for event in service.stream_rag_chat(
                    query="How many participants?",
                    chat_history=[],
                    user_id="test-user",
                    provider="ollama",
                    model="llama3.2",
                )
            ]
        self.assertEqual(events[0]["type"], "sources")
        self.assertEqual(events[1]["data"], "The trial enrolled 40 participants [Source: study.txt].")


if __name__ == "__main__":
    unittest.main()
