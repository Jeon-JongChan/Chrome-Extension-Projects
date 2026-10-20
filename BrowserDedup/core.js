"use strict";

/** URL이 완전히 같은 항목을 첫 항목을 보존하는 삭제 쌍으로 묶는다. */
function duplicatePairs(items) {
  const seen = new Map();
  const pairs = [];
  for (const item of items) {
    if (!item.url) continue;
    // 일반 창과 시크릿 창은 같은 URL이어도 서로 합치지 않는다.
    const key = JSON.stringify([Boolean(item.incognito), item.url]);
    if (seen.has(key)) pairs.push({ keep: seen.get(key), duplicate: item });
    else seen.set(key, item);
  }
  return pairs;
}

/** 현재 창을 기본 범위로 하고 현재 활성 탭, 고정 탭 순으로 보존한다. */
function tabDuplicatePairs(tabs, windowId, allWindows = false) {
  const candidates = [];
  for (const tab of tabs) {
    // 이동 중인 탭은 최종 URL을 아직 알 수 없으므로 정리에서 제외한다.
    if (tab.id >= 0 && tab.url && !tab.pendingUrl &&
        (allWindows || tab.windowId === windowId)) candidates.push(tab);
  }
  /** 현재 보고 있는 탭이 닫히지 않도록 보존 우선순위를 비교한다. */
  function compareTabs(left, right) {
    return Number(right.active && right.windowId === windowId) -
      Number(left.active && left.windowId === windowId) ||
      Number(Boolean(right.pinned)) - Number(Boolean(left.pinned)) ||
      Number(Boolean(right.active)) - Number(Boolean(left.active)) ||
      Number(right.windowId === windowId) - Number(left.windowId === windowId) ||
      left.windowId - right.windowId || left.index - right.index || left.id - right.id;
  }
  candidates.sort(compareTabs);
  return duplicatePairs(candidates);
}

/** 북마크 트리를 폴더 순서대로 펼치고 관리자 지정 항목은 제외한다. */
function editableBookmarks(nodes, path = "", managed = false) {
  const items = [];
  for (const node of nodes) {
    const protectedNode = managed || Boolean(node.unmodifiable);
    if (node.url && !protectedNode) items.push({ ...node, path });
    if (node.children) {
      const nextPath = node.title ? (path ? `${path} / ${node.title}` : node.title) : path;
      items.push(...editableBookmarks(node.children, nextPath, protectedNode));
    }
  }
  return items;
}

/** 닫기 직전에 두 탭의 URL과 창을 다시 확인하고 개별 실패를 집계한다. */
async function closeTabPairs(pairs, api) {
  let removed = 0;
  let skipped = 0;
  for (const { keep, duplicate } of pairs) {
    try {
      const currentKeep = await api.tabs.get(keep.id);
      const currentDuplicate = await api.tabs.get(duplicate.id);
      // 스캔 뒤 이동하거나 창이 바뀐 탭은 오래된 계획으로 닫지 않는다.
      if (currentKeep.url !== keep.url || currentDuplicate.url !== keep.url ||
          currentKeep.pendingUrl || currentDuplicate.pendingUrl ||
          currentKeep.windowId !== keep.windowId ||
          currentDuplicate.windowId !== duplicate.windowId ||
          currentKeep.incognito !== currentDuplicate.incognito) {
        skipped++;
        continue;
      }
      await api.tabs.remove(duplicate.id);
      removed++;
    } catch {
      skipped++;
    }
  }
  return { removed, skipped };
}

/** 미리 본 북마크만 재검증하고 백업 저장에 성공한 뒤 중복을 삭제한다. */
async function removeBookmarkPairs(pairs, api) {
  const current = new Map();
  for (const item of editableBookmarks(await api.bookmarks.getTree())) current.set(item.id, item);
  const valid = [];
  for (const pair of pairs) {
    const keep = current.get(pair.keep.id);
    const duplicate = current.get(pair.duplicate.id);
    if (keep?.url === pair.keep.url && duplicate?.url === pair.keep.url &&
        duplicate.parentId === pair.duplicate.parentId) valid.push({ keep, duplicate });
  }
  if (!valid.length) return { removed: 0, skipped: pairs.length };
  const items = [];
  for (const { duplicate } of valid) items.push(duplicate);
  // 백업 실패 시 삭제를 시작하지 않는다. 기존 백업 덮어쓰기는 화면에서 확인한다.
  await api.storage.local.set({ bookmarkBackup: { savedAt: new Date().toISOString(), items } });
  let removed = 0;
  let skipped = pairs.length - valid.length;
  for (const { keep, duplicate } of valid) {
    try {
      const [liveKeep, liveDuplicate] = await api.bookmarks.get([keep.id, duplicate.id]);
      if (liveKeep.url !== keep.url || liveDuplicate.url !== keep.url ||
          liveDuplicate.parentId !== duplicate.parentId || liveDuplicate.unmodifiable) {
        skipped++;
        continue;
      }
      await api.bookmarks.remove(duplicate.id);
      removed++;
    } catch {
      skipped++;
    }
  }
  return { removed, skipped };
}

/** 백업 중 삭제된 북마크를 원래 폴더에 복원하고 실패한 항목은 남긴다. */
async function restoreBookmarkBackup(api) {
  const { bookmarkBackup } = await api.storage.local.get("bookmarkBackup");
  if (!bookmarkBackup?.items.length) return { restored: 0, remaining: 0 };
  const existing = new Map();
  for (const item of editableBookmarks(await api.bookmarks.getTree())) existing.set(item.id, item);
  const remaining = [];
  let restored = 0;
  for (const item of bookmarkBackup.items) {
    // 삭제되지 않았거나 앞선 복원 시 생성한 항목은 다시 만들지 않는다.
    if (existing.has(item.restoredId || item.id)) continue;
    try {
      const children = await api.bookmarks.getChildren(item.parentId);
      const created = await api.bookmarks.create({
        parentId: item.parentId,
        index: Math.min(item.index ?? children.length, children.length),
        title: item.title,
        url: item.url
      });
      // 저장 실패 후 재시도하더라도 같은 항목을 중복 생성하지 않도록 ID를 기록한다.
      item.restoredId = created.id;
      await api.storage.local.set({ bookmarkBackup });
      restored++;
    } catch {
      remaining.push(item);
    }
  }
  await api.storage.local.set({ bookmarkBackup: { ...bookmarkBackup, items: remaining } });
  return { restored, remaining: remaining.length };
}
