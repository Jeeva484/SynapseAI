from io import BytesIO
from pathlib import PurePath
from zipfile import BadZipFile

from docx import Document as WordDocument
from docx.opc.exceptions import PackageNotFoundError
from pypdf import PdfReader
from pypdf.errors import EmptyFileError, PdfReadError


class DocumentParseError(ValueError):
    pass


class DocumentParser:
    supported_extensions = {".pdf", ".txt", ".md", ".docx"}

    @classmethod
    def parse_file(cls, filename: str, content: bytes) -> str:
        extension = PurePath(filename).suffix.lower()
        if extension not in cls.supported_extensions:
            raise DocumentParseError("Unsupported file type. Upload a PDF, TXT, Markdown, or DOCX file.")
        if not content:
            raise DocumentParseError("The uploaded document is empty.")

        try:
            if extension == ".pdf":
                reader = PdfReader(BytesIO(content), strict=False)
                if reader.is_encrypted:
                    raise DocumentParseError("Encrypted PDFs are not supported.")
                text = "\n".join(page.extract_text() or "" for page in reader.pages)
            elif extension == ".docx":
                document = WordDocument(BytesIO(content))
                text = "\n".join(paragraph.text for paragraph in document.paragraphs)
                for table in document.tables:
                    text += "\n" + "\n".join(
                        " | ".join(cell.text for cell in row.cells) for row in table.rows
                    )
            else:
                text = content.decode("utf-8-sig")
        except DocumentParseError:
            raise
        except (
            UnicodeDecodeError,
            OSError,
            ValueError,
            KeyError,
            BadZipFile,
            PackageNotFoundError,
            PdfReadError,
            EmptyFileError,
        ) as exc:
            raise DocumentParseError(
                f"Could not read this {extension[1:].upper()} document. Verify that the file is valid and not corrupted."
            ) from exc

        cleaned = text.replace("\x00", "").strip()
        if not cleaned:
            raise DocumentParseError("No readable text was found in the document.")
        return cleaned


document_parser = DocumentParser()
