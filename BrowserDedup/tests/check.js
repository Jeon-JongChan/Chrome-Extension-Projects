"use strict";

let checks = 0;

/** 조건이 거짓이면 자체 검사를 실패시키고 성공 수를 기록한다. */
function assert(condition, message) {
  if (!condition) throw new Error(message);
  checks++;
}

/** 비교에 필요한 최소 탭 데이터를 만든다. */
function tab(id, windowId, url, extra = {}) {
  return { id, windowId, url, index: id, active: false, pinned: false, incognito: false, ...extra };
}

/** 북마크 삭제·복원을 실제 데이터 없이 검사하는 브라우저 API를 만든다. */
function bookmarkApi(nodes) {
  const entries = new Map();
  for (const node of nodes) entries.set(node.id, { ...node });
  const data = {};
  let nextId = 100;
  const api = {
    entries,
    data,
    bookmarks: {
      /** 현재 항목을 트리 대신 단일 목록으로 반환한다. */
      async getTree() { return Array.from(entries.values()); },
      /** 요청한 ID가 없으면 브라우저와 동일하게 조회를 실패시킨다. */
      async get(ids) {
        const result = [];
        for (const id of ids) {
          if (!entries.has(id)) throw new Error("없는 북마크");
          result.push(entries.get(id));
        }
        return result;
      },
      /** 지정 폴더의 자식만 조회하고 사라진 폴더는 거부한다. */
      async getChildren(parentId) {
        if (!entries.has(parentId)) throw new Error("없는 폴더");
        const children = [];
        for (const entry of entries.values()) if (entry.parentId === parentId) children.push(entry);
        return children;
      },
      /** 삭제 전에 해당 항목이 백업되어 있는지 검증한다. */
      async remove(id) {
        assert(Boolean(data.bookmarkBackup), "삭제 전 백업이 필요함");
        const backupIds = new Set();
        for (const item of data.bookmarkBackup.items) backupIds.add(item.id);
        assert(backupIds.has(id), "삭제 대상은 백업에 포함되어야 함");
        entries.delete(id);
      },
      /** 새 ID를 가진 북마크를 만들고 지정 위치를 보존한다. */
      async create(details) {
        const created = { id: String(nextId++), ...details };
        entries.set(created.id, created);
        return created;
      }
    },
    storage: {
      local: {
        /** 실제 저장소처럼 값의 복사본을 반환한다. */
        async get() { return structuredClone(data); },
        /** 실제 저장소처럼 값을 복사하여 저장한다. */
        async set(value) { Object.assign(data, structuredClone(value)); }
      }
    }
  };
  return api;
}

/** 정확한 URL 비교, 범위, 변경 감지, 백업과 반복 복원을 검사한다. */
async function runChecks() {
  const url = "https://example.com/page";
  const tabs = [tab(1, 10, url), tab(2, 10, url, { active: true }), tab(3, 20, url)];
  let pairs = tabDuplicatePairs(tabs, 10);
  assert(pairs.length === 1 && pairs[0].duplicate.id === 1, "기본 범위는 현재 창이며 활성 탭을 보존함");
  pairs = tabDuplicatePairs(tabs, 10, true);
  assert(pairs.length === 2 && pairs[1].keep.id === 2, "모든 창에서는 전체에 하나만 남김");
  assert(tabs[0].id === 1, "입력 탭 목록 순서를 변경하지 않음");
  pairs = tabDuplicatePairs([tab(1, 10, url, { pinned: true }), tab(2, 10, url, { active: true })], 10);
  assert(pairs[0].keep.id === 2, "현재 활성 탭은 고정 탭보다 먼저 보존함");
  pairs = tabDuplicatePairs([tab(1, 10, url), tab(2, 10, url, { pinned: true })], 10);
  assert(pairs[0].keep.id === 2, "활성 탭이 없으면 고정 탭을 보존함");
  assert(tabDuplicatePairs([tab(1, 10, url), tab(2, 10, `${url}?q=1`), tab(3, 10, `${url}#a`), tab(4, 10, `${url}/`)], 10).length === 0, "쿼리·해시·끝 슬래시를 임의 정규화하지 않음");
  assert(tabDuplicatePairs([tab(1, 10, url), tab(2, 10, url, { pendingUrl: `${url}/new` }), tab(3, 10, ""), tab(-1, 10, url)], 10).length === 0, "이동 중·빈 URL·없는 ID 탭은 제외함");
  assert(tabDuplicatePairs([tab(1, 10, url), tab(2, 20, url, { incognito: true })], 10, true).length === 0, "일반 탭과 시크릿 탭을 섞지 않음");

  const liveTabs = new Map();
  for (const item of tabs) liveTabs.set(item.id, { ...item });
  const closed = [];
  const tabApi = { tabs: {
    /** 존재하는 탭만 조회한다. */
    async get(id) { if (!liveTabs.has(id)) throw new Error("없는 탭"); return liveTabs.get(id); },
    /** 실제 브라우저 대신 닫은 ID를 기록한다. */
    async remove(id) { closed.push(id); liveTabs.delete(id); }
  } };
  pairs = tabDuplicatePairs(tabs, 10, true);
  liveTabs.get(3).url = "https://example.com/changed";
  let result = await closeTabPairs(pairs, tabApi);
  assert(result.removed === 1 && result.skipped === 1 && closed[0] === 1, "URL이 바뀐 탭은 닫지 않음");
  result = await closeTabPairs(pairs, tabApi);
  assert(result.removed === 0 && result.skipped === 2, "이미 닫힌 탭은 실패를 집계함");
  liveTabs.get(2).pendingUrl = `${url}/moving`;
  result = await closeTabPairs([{ keep: tabs[1], duplicate: tabs[2] }], tabApi);
  assert(result.removed === 0, "남길 탭이 이동 중이면 중복 탭도 보존함");
  delete liveTabs.get(2).pendingUrl;
  liveTabs.get(3).url = url;
  liveTabs.get(3).windowId = 30;
  result = await closeTabPairs([{ keep: tabs[1], duplicate: tabs[2] }], tabApi);
  assert(result.skipped === 1, "창을 옮긴 탭은 오래된 범위로 닫지 않음");

  const tree = [{ id: "0", children: [
    { id: "f", title: "개인", children: [{ id: "a", parentId: "f", title: "원본", url }] },
    { id: "g", title: "관리", unmodifiable: "managed", children: [{ id: "b", url }] }
  ] }];
  const editable = editableBookmarks(tree);
  assert(editable.length === 1 && editable[0].path === "개인", "관리 폴더 하위 항목을 제외하고 경로를 기록함");
  const nodes = [
    { id: "f", title: "폴더" },
    { id: "a", parentId: "f", title: "원본", url, index: 0 },
    { id: "b", parentId: "f", title: "중복", url, index: 1 },
    { id: "c", parentId: "f", title: "변경 예정", url, index: 2 }
  ];
  let api = bookmarkApi(nodes);
  pairs = duplicatePairs(editableBookmarks(nodes));
  api.entries.get("c").url = `${url}/changed`;
  result = await removeBookmarkPairs(pairs, api);
  assert(result.removed === 1 && result.skipped === 1, "미리 본 북마크 URL이 바뀌면 제외함");
  assert(api.entries.has("a") && api.entries.has("c") && !api.entries.has("b"), "남길 북마크와 변경된 항목을 보존함");
  result = await restoreBookmarkBackup(api);
  assert(result.restored === 1 && result.remaining === 0, "삭제된 북마크를 복원함");
  assert(api.entries.get("100").parentId === "f" && api.entries.get("100").index === 1, "원래 폴더와 위치를 복원함");
  result = await restoreBookmarkBackup(api);
  assert(result.restored === 0, "반복 복원 시 추가 중복을 만들지 않음");

  api = bookmarkApi(nodes);
  /** 저장소 용량 오류를 재현한다. */
  api.storage.local.set = async function failStorage() { throw new Error("저장소 용량 오류"); };
  let failed = false;
  try { await removeBookmarkPairs(duplicatePairs(nodes), api); } catch { failed = true; }
  assert(failed && api.entries.size === nodes.length, "백업 저장 실패 시 아무 항목도 삭제하지 않음");

  api = bookmarkApi(nodes);
  pairs = duplicatePairs(nodes);
  api.entries.delete("a");
  result = await removeBookmarkPairs(pairs, api);
  assert(result.removed === 0 && result.skipped === 2, "남길 북마크가 사라지면 나머지를 삭제하지 않음");

  api = bookmarkApi(nodes);
  await removeBookmarkPairs(duplicatePairs(nodes), api);
  api.entries.delete("f");
  result = await restoreBookmarkBackup(api);
  assert(result.restored === 0 && result.remaining === 2 && api.data.bookmarkBackup.items.length === 2, "원래 폴더가 없으면 복원 실패 항목을 백업에 보존함");

  api = bookmarkApi(nodes);
  /** 항목 하나의 삭제 실패를 재현한다. */
  api.bookmarks.remove = async function failOneRemoval(id) {
    if (id === "b") throw new Error("삭제 거부");
    api.entries.delete(id);
  };
  result = await removeBookmarkPairs(duplicatePairs(nodes), api);
  assert(result.removed === 1 && result.skipped === 1, "북마크 일부 삭제 실패에도 나머지는 진행함");
  result = await restoreBookmarkBackup(api);
  assert(result.restored === 1 && api.entries.has("b"), "삭제되지 않은 항목은 복원 시 추가하지 않음");
  return checks;
}

/** 자동화와 수동 실행에서 검사 결과를 동일하게 확인할 수 있게 표시한다. */
async function showCheckResult() {
  const output = document.getElementById("result");
  try {
    const count = await runChecks();
    output.dataset.status = "passed";
    output.textContent = `${count}개 검사 통과`;
  } catch (error) {
    output.dataset.status = "failed";
    output.textContent = `검사 실패: ${error.stack}`;
  }
}

showCheckResult();
