/* Bootstrap JS API 호출 모듈: window.bootstrap 접근은 이 파일에서만 한다. (현재는 토스트만, 모달은 이후 작업) */

const TOAST_DELAY_MS = 4000;

/** 오류 토스트에 메시지를 넣고 보여준다. 일정 시간 뒤 Bootstrap Toast가 자동으로 숨긴다. */
export function showToast(message) {
  const toastEl = document.getElementById('toastError');
  document.getElementById('toastErrorBody').textContent = message;
  window.bootstrap.Toast.getOrCreateInstance(toastEl, { delay: TOAST_DELAY_MS }).show();
}
