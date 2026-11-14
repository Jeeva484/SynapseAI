import re
import zlib
from typing import Tuple

class DocumentParser:
    @staticmethod
    def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> str:
        """
        Robust stream extraction for unencrypted standard PDF streams
        without relying on heavy third-party system dependencies.
        """
        extracted = []
        # Pattern to locate PDF object stream data
        stream_pattern = re.compile(rb'stream[\r\n]+(.*?)[\r\n]+endstream', re.DOTALL)
        for match in stream_pattern.finditer(pdf_bytes):
            stream_data = match.group(1)
            # Try FlateDecode (zlib decompress)
            decompressed = None
            try:
                decompressed = zlib.decompress(stream_data)
            except Exception:
                try:
                    decompressed = zlib.decompress(stream_data, -15)
                except Exception:
                    decompressed = stream_data

            if decompressed:
                # Extract text within parentheses in PDF operators (e.g., (text) Tj or [(t)(e)(x)(t)] TJ)
                text_matches = re.findall(rb'\((.*?)\)\s*(?:Tj|TJ|\')', decompressed)
                for tm in text_matches:
                    try:
                        clean = tm.decode('utf-8', errors='ignore')
                        clean = clean.replace('\\n', '\n').replace('\\r', ' ').replace('\\t', ' ')
                        if clean.strip():
                            extracted.append(clean)
                    except Exception:
                        continue

        text = " ".join(extracted)
        # If stream parsing returned little text, fallback to ASCII/UTF-8 string scanning
        if len(text.strip()) < 50:
            raw_strings = re.findall(rb'[A-Za-z0-9 .,:;!?\'"\(\)\-\_\n]{4,}', pdf_bytes)
            text = " ".join([s.decode('latin-1', errors='ignore') for s in raw_strings if not s.startswith(rb'/')])

        return text.strip()

    @staticmethod
    def parse_file(filename: str, content: bytes) -> str:
        lower = filename.lower()
        if lower.endswith(".pdf"):
            return DocumentParser.extract_text_from_pdf_bytes(content)
        try:
            return content.decode("utf-8")
        except UnicodeDecodeError:
            return content.decode("latin-1", errors="ignore")

document_parser = DocumentParser()
