import unittest
import uuid
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException

from app.core.guest import guest_user_id
from app.api.v1.endpoints.documents import _stored_file_path, delete_document


class GuestSessionTests(unittest.TestCase):
    def test_guest_session_ids_are_validated_and_isolated(self):
        first = guest_user_id(str(uuid.uuid4()))
        second = guest_user_id(str(uuid.uuid4()))
        self.assertTrue(first.startswith("guest_"))
        self.assertNotEqual(first, second)
        with self.assertRaises(HTTPException):
            guest_user_id("not-a-uuid")


class GuestDocumentTests(unittest.IsolatedAsyncioTestCase):
    async def test_delete_guest_document_removes_its_uploaded_file(self):
        session_id = str(uuid.uuid4())
        user_id = guest_user_id(session_id)
        document_id = str(uuid.uuid4())
        with TemporaryDirectory() as directory:
            with patch("app.api.v1.endpoints.documents.settings.DATA_DIR", Path(directory)):
                upload_path = _stored_file_path(user_id, document_id, ".txt")
                upload_path.parent.mkdir(parents=True)
                upload_path.write_text("test")
                with patch(
                    "app.api.v1.endpoints.documents.vector_store.delete_document_vectors",
                    new_callable=AsyncMock,
                ) as delete_vectors:
                    await delete_document(
                        document_id,
                        current_user=None,
                        db=None,
                        x_guest_session=session_id,
                    )
                delete_vectors.assert_awaited_once_with(document_id, user_id)
                self.assertFalse(upload_path.exists())

    async def test_delete_guest_document_rejects_invalid_ids_before_vector_access(self):
        with patch(
            "app.api.v1.endpoints.documents.vector_store.delete_document_vectors",
            new_callable=AsyncMock,
        ) as delete_vectors:
            with self.assertRaises(HTTPException) as raised:
                await delete_document(
                    "../outside",
                    current_user=None,
                    db=None,
                    x_guest_session=str(uuid.uuid4()),
                )
        self.assertEqual(raised.exception.status_code, 404)
        delete_vectors.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
