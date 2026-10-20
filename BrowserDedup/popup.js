"use strict";

const cleanButton = document.getElementById("clean");
const refreshButton = document.getElementById("refresh");
const summary = document.getElementById("summary");
const status = document.getElementById("status");
let busy = false;
let scanVersion = 0;

/** 선택 범위의 최신 탭을 조회하여 삭제 계획을 만든다. */
async function readTabPairs() {
  const allWindows = document.querySelector('input[name="scope"]:checked').value === "all";
  const currentWindow = await chrome.windows.getCurrent();
  const query = { windowType: "normal" };
  if (!allWindows) query.windowId = currentWindow.id;
  const tabs = await chrome.tabs.query(query);
  return tabDuplicatePairs(tabs, currentWindow.id, allWindows);
}

/** 오래된 비동기 조회가 새 범위의 표시를 덮어쓰지 않도록 갱신한다. */
async function refreshTabs() {
  const version = ++scanVersion;
  cleanButton.disabled = true;
  document.getElementById("all-warning").hidden =
    document.querySelector('input[name="scope"]:checked').value !== "all";
  try {
    const pairs = await readTabPairs();
    if (version !== scanVersion) return;
    summary.textContent = pairs.length ? `중복 탭 ${pairs.length}개를 닫을 수 있습니다.` : "중복 탭이 없습니다.";
    cleanButton.disabled = busy || !pairs.length;
  } catch (error) {
    if (version === scanVersion) status.textContent = `탭 조회 실패: ${error.message}`;
  }
}

/** 사용자가 선택한 범위만 다시 조회해 중복 탭을 닫는다. */
async function cleanTabs() {
  if (busy) return;
  busy = true;
  cleanButton.disabled = true;
  refreshButton.disabled = true;
  for (const radio of document.querySelectorAll('input[name="scope"]')) radio.disabled = true;
  status.textContent = "중복 탭을 정리하고 있습니다.";
  try {
    const result = await closeTabPairs(await readTabPairs(), chrome);
    status.textContent = `${result.removed}개 닫음${result.skipped ? ` · 변경되었거나 닫을 수 없는 ${result.skipped}개 건너뜀` : ""}`;
  } catch (error) {
    status.textContent = `탭 정리 실패: ${error.message}`;
  } finally {
    busy = false;
    refreshButton.disabled = false;
    for (const radio of document.querySelectorAll('input[name="scope"]')) radio.disabled = false;
    await refreshTabs();
  }
}

cleanButton.addEventListener("click", cleanTabs);
refreshButton.addEventListener("click", refreshTabs);
for (const radio of document.querySelectorAll('input[name="scope"]')) radio.addEventListener("change", refreshTabs);
refreshTabs();
