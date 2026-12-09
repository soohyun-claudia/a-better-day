"""T-14 기본 화면을 임시 정적 서버와 Chrome으로 검증한다."""
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import subprocess
import tempfile
import threading
from html import unescape

ROOT = Path(__file__).resolve().parents[2]
STATIC = ROOT / 'src/main/resources/static'
REPORT = ROOT / 'docs/review'
PROBE = '''<script>
/** T-14 정적 골격의 화면 크기와 구조를 측정한다. */
function collectReviewMetrics() {
  const result = {viewport: [innerWidth, innerHeight],
    document: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    body: [document.body.scrollWidth, document.body.scrollHeight],
    overflow: getComputedStyle(document.body).overflow, regions: {}, duplicateIds: [],
    missingBootstrapClasses: [], inlineStyles: document.querySelectorAll('[style]').length,
    bootstrapVersion: window.bootstrap.Modal.VERSION};
  const ids = new Set();
  for (const node of document.querySelectorAll('[id]')) {
    if (ids.has(node.id)) result.duplicateIds.push(node.id);
    ids.add(node.id);
  }
  for (const id of ['topBar', 'mainContent', 'sectionSchedule', 'sectionTodo',
                    'sectionDone', 'sectionWish', 'bottomBar', 'tfTodoAdd']) {
    const node = document.getElementById(id);
    const box = node.getBoundingClientRect();
    result.regions[id] = {tag: node.tagName, x: box.x, y: box.y,
      width: box.width, height: box.height,
      inside: box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight};
  }
  const input = document.getElementById('tfTodoAdd');
  input.focus();
  result.inputFocused = document.activeElement === input;
  result.inputLabel = input.getAttribute('aria-label');
  result.inputOutlineWidth = getComputedStyle(input).outlineWidth;
  input.blur();
  const output = document.createElement('script');
  output.id = 't14ReviewMetrics';
  output.type = 'application/json';
  output.textContent = JSON.stringify(result);
  document.body.append(output);
}
collectReviewMetrics();
</script>'''


class Handler(SimpleHTTPRequestHandler):
    """원본 파일을 수정하지 않고 응답에 측정 코드만 추가한다."""

    def __init__(self, *args, **kwargs):
        """정적 루트만 제공한다."""
        super().__init__(*args, directory=str(STATIC), **kwargs)

    def do_GET(self):
        """리뷰 페이지 응답에만 측정 스크립트를 삽입한다."""
        if self.path == '/index.html':
            source = (STATIC / 'index.html').read_text(encoding='utf-8')
            data = source.replace('</body>', PROBE + '</body>').encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            super().do_GET()


def main():
    """1920×1080에서 영역·넘침·초점·Bootstrap 로드를 검증한다."""
    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with tempfile.TemporaryDirectory(prefix='t14-browser-') as profile:
            command = ['C:/Program Files/Google/Chrome/Application/chrome.exe',
                       '--headless=new', '--disable-gpu', '--no-first-run',
                       '--no-default-browser-check', '--disable-background-networking',
                       '--disable-extensions', '--window-size=1942,1178',
                       '--force-device-scale-factor=1', '--user-data-dir=' + profile,
                       '--screenshot=' + str(REPORT / 'T-14-screen.png'), '--dump-dom',
                       'http://127.0.0.1:' + str(server.server_port) + '/index.html']
            run = subprocess.run(command, capture_output=True, text=True, encoding='utf-8',
                                 errors='replace', timeout=45)
            assert run.returncode == 0, '브라우저 실행 실패'
            match = re.search(r'<script id="t14ReviewMetrics" type="application/json">(.*?)</script>',
                              run.stdout, re.S)
            assert match, '측정 결과 없음'
            result = json.loads(unescape(match.group(1)))
            (REPORT / 'T-14-layout-result.json').write_text(
                json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            assert result['viewport'] == [1920, 1080], '뷰포트 불일치'
            assert result['document'] == [1920, 1080], '페이지 넘침'
            assert all(region['inside'] for region in result['regions'].values()), '영역 넘침'
            assert not result['duplicateIds'], '중복 ID'
            assert result['bootstrapVersion'] == '5.3.8', 'Bootstrap 버전 불일치'
            assert result['inputFocused'] and result['inputLabel'], '입력 접근성 문제'
            print(json.dumps(result, ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
