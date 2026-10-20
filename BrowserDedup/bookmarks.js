"use strict";

const scanButton = document.getElementById("scan");
const removeButton = document.getElementById("remove");
const restoreButton = document.getElementById("restore");
const downloadButton = document.getElementById("download");
const status = document.getElementById("status");
let pairs = [];
let busy = false;

/** 현재 삭제 계획과 저장된 백업에 맞춰 버튼을 활성화한다. */
async function updateButtons() {
  const { bookmarkBackup } = await chrome.storage.local.get("bookmarkBackup");
  scanButton.disabled = busy;
  removeButton.disabled = busy || !pairs.length;
  restoreButton.disabled = busy || !bookmarkBackup?.items.length;
  downloadButton.disabled = busy || !bookmarkBackup?.items.length;
}

/** 북마크 제목과 URL은 HTML로 해석하지 않고 텍스트로 표시한다. */
function renderPairs() {
  const body = document.getElementById("duplicates");
  body.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (const { keep, duplicate } of pairs) {
    const row = document.createElement("tr");
    for (const text of [`${duplicate.title || "제목 없음"}\n${duplicate.url}`, keep.path, duplicate.path]) {
      const cell = document.createElement("td");
      cell.textContent = text;
      row.append(cell);
    }
    fragment.append(row);
  }
  body.append(fragment);
  document.getElementById("summary").textContent = `삭제할 중복 북마크 ${pairs.length}개`;
}

/** 선택 권한을 사용자 클릭에서 요청하고 중복 목록만 조회한다. */
async function scanBookmarks() {
  if (busy) return;
  busy = true;
  scanButton.disabled = true;
  removeButton.disabled = true;
  restoreButton.disabled = true;
  downloadButton.disabled = true;
  try {
    // 권한 요청 전에 다른 비동기 작업을 기다리지 않아 사용자 동작을 유지한다.
    const granted = await chrome.permissions.request({ permissions: ["bookmarks"] });
    if (!granted) {
      status.textContent = "북마크 권한을 허용해야 조회할 수 있습니다.";
      return;
    }
    pairs = duplicatePairs(editableBookmarks(await chrome.bookmarks.getTree()));
    renderPairs();
    scanButton.textContent = "다시 중복 찾기";
    status.textContent = pairs.length ? "목록을 확인한 뒤 삭제를 누르세요." : "중복 북마크가 없습니다.";
  } catch (error) {
    pairs = [];
    renderPairs();
    status.textContent = `북마크 조회 실패: ${error.message}`;
  } finally {
    busy = false;
    await updateButtons();
  }
}

/** 여러 관리 탭의 삭제·복원을 브라우저 기본 잠금으로 직렬화한다. */
async function mutateBookmarks(event) {
  if (busy) return;
  const restoring = event.currentTarget === restoreButton;
  busy = true;
  await updateButtons();
  try {
    /** 잠금을 얻은 화면에서만 확인 후 백업과 북마크를 변경한다. */
    async function withBookmarkLock(lock) {
      if (!lock) {
        status.textContent = "다른 북마크 정리 탭에서 작업 중입니다. 잠시 뒤 다시 시도하세요.";
        return;
      }
      if (!await chrome.permissions.contains({ permissions: ["bookmarks"] })) {
        status.textContent = "중복 찾기를 눌러 북마크 권한을 먼저 허용하세요.";
        return;
      }
      if (restoring) {
        const result = await restoreBookmarkBackup(chrome);
        status.textContent = `${result.restored}개 복원 · 복원하지 못한 ${result.remaining}개는 백업에 유지했습니다.`;
      } else {
        const { bookmarkBackup } = await chrome.storage.local.get("bookmarkBackup");
        const warning = bookmarkBackup?.items.length ? "\n이전 삭제 백업은 이번 백업으로 교체됩니다." : "";
        if (!confirm(`목록의 중복 북마크 ${pairs.length}개를 삭제할까요?\n폴더 순서상 첫 북마크는 남깁니다.${warning}`)) return;
        const result = await removeBookmarkPairs(pairs, chrome);
        status.textContent = `${result.removed}개 삭제 · 변경되었거나 삭제할 수 없는 ${result.skipped}개 건너뜀. 마지막 삭제를 복원할 수 있습니다.`;
      }
      pairs = [];
      renderPairs();
    }
    await navigator.locks.request("bookmark-mutation", { ifAvailable: true }, withBookmarkLock);
  } catch (error) {
    status.textContent = `작업 실패: ${error.message} · 저장된 백업을 확인하세요.`;
  } finally {
    busy = false;
    await updateButtons();
  }
}

/** 마지막 삭제 백업을 별도 권한 없이 JSON 파일로 내려받는다. */
async function downloadBackup() {
  try {
    const { bookmarkBackup } = await chrome.storage.local.get("bookmarkBackup");
    if (!bookmarkBackup?.items.length) return;
    const blob = new Blob([JSON.stringify(bookmarkBackup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `북마크-삭제-백업-${bookmarkBackup.savedAt.slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    /** 다운로드가 URL을 읽을 시간을 준 뒤 메모리를 해제한다. */
    function releaseDownloadUrl() { URL.revokeObjectURL(url); }
    setTimeout(releaseDownloadUrl, 60000);
  } catch (error) {
    status.textContent = `백업 저장 실패: ${error.message}`;
  }
}

scanButton.addEventListener("click", scanBookmarks);
removeButton.addEventListener("click", mutateBookmarks);
restoreButton.addEventListener("click", mutateBookmarks);
downloadButton.addEventListener("click", downloadBackup);
/** 초기 백업 조회 실패를 화면에 표시한다. */
function showInitialError(error) { status.textContent = `백업 조회 실패: ${error.message}`; }
updateButtons().catch(showInitialError);
