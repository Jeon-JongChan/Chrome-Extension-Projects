# 중복 탭·북마크 정리
# Clean Up Duplicate Tabs & Bookmarks

Chrome과 Edge에서 동일한 URL의 탭과 북마크를 정리하는 Manifest V3 확장 프로그램입니다. 별도 빌드나 패키지 설치가 필요 없습니다.
A Manifest V3 extension for Chrome and Edge to clean up duplicate tabs and bookmarks with identical URLs. No separate build or package installation is required.

## 설치
## Installation

1. Chrome에서 `chrome://extensions`, Edge에서 `edge://extensions`를 엽니다.
   Open `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
2. **개발자 모드**를 켭니다.
   Turn on **Developer mode**.
3. **압축해제된 확장 프로그램을 로드합니다** 또는 **압축 풀린 확장 로드**를 누릅니다.
   Click **Load unpacked**.
4. `manifest.json`이 있는 이 프로젝트 폴더를 선택합니다.
   Select this project folder containing `manifest.json`.
5. 확장 프로그램 메뉴에서 **중복 탭·북마크 정리**를 고정합니다.
   Pin **Clean Up Duplicate Tabs & Bookmarks** from the extensions menu.

공식 설치 안내: [Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked), [Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading).
Official installation guide: [Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked), [Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading).

## 탭 정리
## Tab Cleanup

- 확장 아이콘을 누르면 기본으로 **현재 창**의 중복 수를 표시합니다.
  Clicking the extension icon shows the number of duplicates in the **current window** by default.
- **중복 탭 닫기**를 누르면 현재 창에 URL별 하나만 남깁니다.
  Clicking **Close Duplicate Tabs** leaves only one tab per URL in the current window.
- **모든 창**을 선택하면 같은 브라우저 프로필의 접근 가능한 모든 일반 브라우저 창을 함께 정리합니다. 다른 창의 마지막 탭이 닫히면 해당 창도 닫힐 수 있습니다.
  Selecting **All Windows** cleans up all accessible regular browser windows in the same browser profile. If the last tab of another window is closed, that window may also close.
- 현재 창의 활성 탭, 고정 탭, 다른 창의 활성 탭, 현재 창의 탭, 창 ID·왼쪽 탭 순으로 우선 보존합니다.
  Preserves tabs in priority order: active tab in current window, pinned tabs, active tabs in other windows, tabs in current window, window ID and leftmost tabs.
- 쿼리 문자열, `#` 조각, 끝 슬래시를 포함한 URL 문자열 전체가 같아야 중복입니다. 이동 중인 탭과 URL을 읽을 수 없는 탭은 제외합니다.
  A duplicate requires an exact match of the entire URL string, including query strings, `#` hash fragments, and trailing slashes. Tabs currently navigating or whose URLs cannot be read are excluded.
- 일반 창과 시크릿·InPrivate 창은 서로 합치지 않습니다. 시크릿 사용은 브라우저 확장 설정에서 별도로 허용해야 합니다.
  Normal windows and Incognito/InPrivate windows are not merged. Incognito usage must be explicitly allowed in the browser extension settings.
- 닫힌 탭은 브라우저의 `Ctrl+Shift+T`로 다시 열 수 있습니다. 작성 중인 입력 내용이나 페이지 상태의 복원은 보장하지 않습니다.
  Closed tabs can be reopened using the browser's `Ctrl+Shift+T`. Restoration of unsaved input or page state is not guaranteed.

Chrome과 Edge 사이, 서로 다른 프로필 사이의 탭은 함께 정리할 수 없습니다. 버튼을 누를 때만 정리하며 새 탭을 자동으로 닫지 않습니다.
Tabs cannot be cleaned across Chrome and Edge, or across different profiles. Cleanup only occurs when clicking the button and does not automatically close newly opened tabs.

## 북마크 정리
## Bookmark Cleanup

1. 팝업의 **중복 북마크 정리**를 눌러 관리 탭을 엽니다.
   Click **Clean Duplicate Bookmarks** in the popup to open the management tab.
2. **권한 허용 후 중복 찾기**를 누르고 북마크 접근을 허용합니다. 거부해도 탭 정리는 사용할 수 있습니다.
   Click **Find Duplicates After Permission** and grant bookmark access. Tab cleanup is still available even if denied.
3. URL, 남길 폴더, 삭제할 폴더 목록을 확인합니다. 전체 북마크 트리를 폴더 순서대로 읽어 동일 URL의 첫 항목을 남깁니다.
   Review the list of URLs, folders to keep, and folders to delete. The entire bookmark tree is read in folder order, keeping the first occurrence of each URL.
4. **목록의 중복 삭제**를 누르고 삭제 수를 확인합니다. 삭제 전에 로컬 백업을 저장하며 저장 실패 시 삭제를 시작하지 않습니다.
   Click **Delete Duplicates in List** and check the number of deletions. A local backup is saved before deletion, and deletion will not proceed if saving fails.
5. **마지막 삭제 복원**으로 삭제한 항목을 원래 폴더와 가능한 원래 위치에 다시 만듭니다. 원래 폴더가 사라지거나 쓰기가 실패하면 해당 항목을 백업에 유지합니다.
   Click **Restore Last Deletion** to recreate deleted items in their original folder and position where possible. If the original folder is gone or writing fails, those items are kept in the backup.

폴더와 관리자 지정 북마크는 정리 대상에서 제외합니다. 제목이 달라도 URL이 같으면 중복입니다. 서로 다른 폴더에 의도적으로 둔 같은 URL도 삭제 대상에 포함되므로 목록을 확인하세요.
Folders and managed bookmarks are excluded from cleanup. Bookmarks with identical URLs are duplicates even if titles differ. Intentionally placed identical URLs in different folders will also be targeted for deletion, so please check the list.

백업은 마지막 정리 **1회분**입니다. 다음 삭제는 확인 후 이전 백업을 교체합니다. **백업 파일 저장**으로 JSON 기록을 따로 보관할 수 있습니다. JSON 파일을 가져오는 기능은 제공하지 않습니다. 확장을 제거하면 확장 내부의 백업도 지워집니다. 북마크를 다시 생성하므로 원래 ID와 생성 시각은 유지되지 않습니다.
Backups hold only the **single latest** cleanup session. The next deletion replaces the previous backup after confirmation. You can save JSON records separately via **Save Backup File**. Importing JSON files is not supported. Uninstalling the extension deletes the internal backup. Recreating bookmarks does not preserve original IDs or creation timestamps.

작업이 끝날 때까지 북마크 관리 탭을 열어 두세요. 도중에 탭을 닫아 작업이 중단되어도 삭제 전 저장한 백업에서 복원할 수 있습니다. 북마크 동기화를 사용 중이면 삭제와 복원이 연결된 다른 기기에도 반영될 수 있습니다.
Keep the bookmark management tab open until the operation finishes. Even if interrupted by closing the tab, you can restore from the backup saved prior to deletion. If bookmark sync is enabled, deletions and restorations may sync to other connected devices.

## 권한과 개인정보
## Permissions & Privacy

- `tabs`: 중복 비교에 필요한 탭 URL을 읽습니다. [공식 API 안내](https://developer.chrome.com/docs/extensions/reference/api/tabs#permissions)
  `tabs`: Reads tab URLs required for duplicate comparison. [Official API Reference](https://developer.chrome.com/docs/extensions/reference/api/tabs#permissions)
- `storage`: 삭제할 북마크의 백업을 이 확장의 로컬 저장소에 보관합니다.
  `storage`: Stores backups of deleted bookmarks in this extension's local storage.
- 선택 권한 `bookmarks`: 사용자가 북마크 조회를 선택한 경우에만 요청합니다. [선택 권한 안내](https://developer.chrome.com/docs/extensions/reference/api/permissions#step-3-request-optional-permissions)
  Optional permission `bookmarks`: Requested only when the user chooses to look up bookmarks. [Optional Permissions Guide](https://developer.chrome.com/docs/extensions/reference/api/permissions#step-3-request-optional-permissions)

외부 서버 통신, 추적, 웹페이지 내용 읽기, 콘텐츠 스크립트, 백그라운드 실행은 없습니다.
There is no external server communication, tracking, webpage content reading, content scripts, or background execution.

## 검증
## Verification

`tests/check.html`을 Chrome 또는 Edge로 열면 가상 브라우저 API로 자체 검사를 실행합니다. 실제 탭이나 북마크는 변경하지 않습니다. URL 비교, 창 범위, 보존 우선순위, 변경된 항목 제외, 백업 실패 시 삭제 방지, 부분 실패와 반복 복원을 검사합니다.
Opening `tests/check.html` in Chrome or Edge runs self-tests using mock browser APIs. It does not alter actual tabs or bookmarks. It tests URL comparisons, window scopes, preservation priorities, exclusion of modified items, preventing deletion upon backup failure, partial failures, and repeated restorations.

실제 브라우저에서는 같은 URL 탭을 한 창에 두 개, 다른 창에 한 개 연 뒤 현재 창 정리와 모든 창 정리를 순서대로 확인하세요. 북마크는 임시 폴더에 동일 URL 항목을 만들어 미리 보기·삭제·복원을 확인하세요.
In an actual browser, open two tabs with identical URLs in one window and one in another window, then test current window cleanup followed by all windows cleanup. For bookmarks, create duplicate URL items in a temporary folder to verify preview, deletion, and restoration.
