"""T-13 정적 자산과 DB 없는 브라우저 렌더링을 검증한다."""
import functools
import hashlib
import json
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import subprocess
import tempfile
import threading

ROOT = Path(__file__).resolve().parents[2]
STATIC = ROOT / 'src/main/resources/static'
REPORT = ROOT / 'docs/review'


class AssetParser(HTMLParser):
    """HTML 자산 참조와 식별자를 수집한다."""

    def __init__(self):
        """수집 목록을 초기화한다."""
        super().__init__()
        self.ids = []
        self.assets = []

    def handle_starttag(self, tag, attrs):
        """검증에 필요한 속성만 수집한다."""
        values = dict(attrs)
        if 'id' in values:
            self.ids.append(values['id'])
        if tag in ('script', 'link'):
            self.assets.append(values.get('src', values.get('href', '')))


def main():
    """로컬 자산 검사와 브라우저 렌더링을 수행한다."""
    parser = AssetParser()
    parser.feed((STATIC / 'index.html').read_text(encoding='utf-8'))
    css = (STATIC / 'css/common.css').read_text(encoding='utf-8')
    assert len(parser.ids) == len(set(parser.ids)), '중복 ID'
    assert not re.search(r'@import|https?://|url\(', css), '외부 CSS 참조'
    assert all(asset.startswith('/') for asset in parser.assets), '외부 HTML 자산'
    vendor = {}
    for asset in parser.assets:
        if '/vendor/' in asset:
            path = STATIC / asset.lstrip('/')
            data = path.read_bytes()
            assert b'5.3.8' in data[:200], 'Bootstrap 버전'
            vendor[asset] = {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
    output = {'vendor': vendor, 'duplicateIds': False,
              'missingAssets': [a for a in parser.assets if not (STATIC / a.lstrip('/')).is_file()]}
    handler = functools.partial(SimpleHTTPRequestHandler, directory=str(STATIC))
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with tempfile.TemporaryDirectory(prefix='t13-browser-') as profile:
            browser = Path('C:/Program Files/Google/Chrome/Application/chrome.exe')
            command = [str(browser), '--headless=new', '--disable-gpu', '--no-first-run',
                       '--no-default-browser-check', '--disable-background-networking',
                       '--disable-extensions', '--hide-scrollbars', '--window-size=1920,1080',
                       '--force-device-scale-factor=1', '--user-data-dir=' + profile,
                       '--screenshot=' + str(REPORT / 'T-13-screen.png'), '--dump-dom',
                       'http://127.0.0.1:' + str(server.server_port) + '/index.html']
            result = subprocess.run(command, capture_output=True, text=True, encoding='utf-8',
                                    errors='replace', timeout=45)
            output['browserExitCode'] = result.returncode
            output['renderedHtml'] = '<main id="mainContent"' in result.stdout
            output['screenshotExists'] = (REPORT / 'T-13-screen.png').is_file()
            assert result.returncode == 0 and output['renderedHtml'], '브라우저 렌더링 실패'
    finally:
        server.shutdown()
        server.server_close()
    (REPORT / 'T-13-static-result.json').write_text(
        json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(output, ensure_ascii=False))


if __name__ == '__main__':
    main()
