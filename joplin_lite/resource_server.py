import logging
import os
import threading

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from . import JOPLIN_PROFILE_PATH


logger = logging.getLogger(__name__)

RESOURCES_DIR = JOPLIN_PROFILE_PATH / "resources"
RESOURCE_SERVER_PORT = 41180

class JoplinResourceHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        logger.debug(f"translate_path {path=}")
        clean_path = path.lstrip('/')
        file_hash = clean_path.split('.')[0]

        if len(file_hash) == 32:
            for filename in os.listdir(RESOURCES_DIR):
                if filename.startswith(file_hash):
                    file_path = os.path.join(RESOURCES_DIR, filename)
                    logger.debug(f"translate_path returning {file_path=}")
                    return file_path

        return super().translate_path(path)

    def guess_type(self, path):
        # 1. First, check the actual file header bytes for disguised images
        try:
            with open(path, 'rb') as f:
                header = f.read(8)
                if header.startswith(b'\x89PNG\r\n\x1a\n'):
                    return 'image/png'
                elif header.startswith(b'\xff\xd8\xff'):
                    return 'image/jpeg'
                elif header.startswith( (b'GIF87a', b'GIF89a') ):
                    return 'image/gif'
        except Exception:
            pass

        # 2. Fallback to standard MIME type guessing based on extension
        return super().guess_type(path)


def start_resource_server(port=RESOURCE_SERVER_PORT):
    # Use ThreadingHTTPServer and allow port number to be reused
    server = ThreadingHTTPServer(
        ("127.0.0.1", RESOURCE_SERVER_PORT), JoplinResourceHandler, bind_and_activate=False)
    server.allow_reuse_address = True
    server.server_bind()
    server.server_activate()

    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    logger.info(f"Started resource server on port {port}")
