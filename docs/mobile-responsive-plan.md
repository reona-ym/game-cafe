# スマホ縦・横画面（レスポンシブ）対応プラン

## 1. 現状のコードベース確認結果（`origin/main` / `28570d9`）

現在リポジトリにはプロトタイプ一式（React + TypeScript + Tailwind CSS v4 + HTML5 Canvas）が含まれています。

- **画面構造（[src/App.tsx](file:///home/antigravity/reona-ym/game-cafe/src/App.tsx)）**
  - ルート要素が `h-screen w-screen overflow-hidden` となっており、モバイルブラウザのアドレスバー表示時に上下が見切れる要因になります。
  - ヘッダー（`h-12`）にタイトル・バージョン表記・時刻/時間帯・プログレスバー・再生速度ボタン群・リセットボタンが横並びで配置されており、幅 900px 未満では横にはみ出します。
  - メイン領域が横並び固定（`flex`）で、右パネルが `w-[388px] shrink-0`、キャンバス下に `OperationLog`（`h-36` = 144px）が固定配置されています。
  - `drawFrame` の最小サイズ制約が `Math.max(320, ...)` / `Math.max(220, ...)` になっており、狭いコンテナからはみ出します。
- **その他コンポーネント**
  - [src/components/ResultModal.tsx](file:///home/antigravity/reona-ym/game-cafe/src/components/ResultModal.tsx): 内部スクロールがなく、スマホ横画面（高さ 375〜430px）で上下が見切れます。また KPI が `grid-cols-3` 固定のためスマホ縦画面で窮屈になります。
  - [src/components/OperationLog.tsx](file:///home/antigravity/reona-ym/game-cafe/src/components/OperationLog.tsx): 高さ `h-36` 固定のため、タブ内で全高表示するオプションがありません。
  - [index.html](file:///home/antigravity/reona-ym/game-cafe/index.html): `viewport-fit=cover` が未設定で、ノッチ / Dynamic Island 周りのセーフエリア配慮がありません。

---

## 2. 画面モード別の設計方針

デスクトップの表示は一切崩さず、端末の画面サイズと向きに応じて以下の **3モード** に切り替えます。

| モード | 判定条件の目安 | レイアウト構成 |
| --- | --- | --- |
| **デスクトップ** | 幅 `>= 1024px` かつ 高さ `> 540px` | 現行どおり（左：Canvas + 下部ログ / 右：`w-[388px]` に注文プレビュー＋統計・ルール） |
| **スマホ横画面** | 横向き かつ（幅 `< 1024px` または 高さ `<= 540px`） | 左：Canvas 全高表示 / 右：`w-[280px]〜[310px]` の **3タブパネル**（統計・ルール / 注文 / ログ） |
| **スマホ縦画面** | 縦向き かつ 幅 `< 1024px` | 上：Canvas（1000:620 比率で全幅表示） / 下：残り領域に **3タブパネル**（統計・ルール / 注文 / ログ） |

---

## 3. 具体的な実装タスク

### Step 1: ビューポート・基本スタイル調整
- **[index.html](file:///home/antigravity/reona-ym/game-cafe/index.html)**
  - `viewport` メタタグに `viewport-fit=cover` を追加する。
- **[src/index.css](file:///home/antigravity/reona-ym/game-cafe/src/index.css)**
  - `overscroll-behavior: none;` を設定し、モバイルでのオーバースクロール（引っ張り更新など）を抑制する。
  - `button` に `touch-action: manipulation;` を設定し、連続タップ時のダブルタップズームを防止する。

### Step 2: レスポンシブ判定フックとヘッダー最適化（[src/App.tsx](file:///home/antigravity/reona-ym/game-cafe/src/App.tsx)）
- 画面モード判定フック（例：`useLayoutMode()` -> `'desktop' | 'mobile-landscape' | 'mobile-portrait'`）を追加する。
- ルート要素を `h-dvh w-screen` に変更し、`env(safe-area-inset-left/right/bottom)` を適用する。
- **ヘッダーの出し分け**
  - **デスクトップ**: 現行のまま（`h-12`）。
  - **スマホ横画面**: `h-10` の1行コンパクト表示（バージョン表記・プログレスバーは非表示、再生ボタンは `停止` / `1x` / `2x` に短縮）。
  - **スマホ縦画面**: 2段構成またはコンパクトヘッダー（上段：タイトル短縮＋時刻・時間帯、下段：再生コントロール＋リセット）にし、360〜430px 幅でも折り返し・はみ出しが起きないようにする。

### Step 3: 縦画面・横画面のメインワークスペース構築（[src/App.tsx](file:///home/antigravity/reona-ym/game-cafe/src/App.tsx)）
- `drawFrame` の最小クランプ値を `160 × 120` 程度まで下げ、コンテナサイズに合わせてキャンバスがはみ出さず描画されるようにする。
- **スマホ横画面**:
  - 左側に Canvas（下部の常時ログは非表示にして高さを最大化）。
  - 右側に `w-[280px] sm:w-[310px]` のタブパネル（`統計・ルール` / `注文` / `ログ`）。
  - `注文` タブには `activePreview` 表示中に分かるインジケーター（青いドット）を付ける。
- **スマホ縦画面**:
  - 縦積みレイアウト（`flex-col`）。
  - 上部に Canvas 領域を配置（幅いっぱいに `1000:620` の比率で収め、高さ上限を `max-h-[40dvh]` 等に抑えて下部の操作領域を確保）。
  - 下部の残り高さ（`flex-1 min-h-0`）に 3タブパネル（`統計・ルール` / `注文` / `ログ`）を配置し、片手でルール変更・統計確認・注文確認・ログ閲覧ができるようにする。

### Step 4: 各サブコンポーネントのモバイル対応
- **[src/components/OperationLog.tsx](file:///home/antigravity/reona-ym/game-cafe/src/components/OperationLog.tsx)**
  - `fillHeight?: boolean` prop を追加し、モバイルの「ログ」タブ内では `flex-1 min-h-0` でパネル全高に広がるようにする。
  - ヘッダー内のフィルターボタンが狭い幅でも崩れないよう `flex-wrap` に対応する。
- **[src/components/ResultModal.tsx](file:///home/antigravity/reona-ym/game-cafe/src/components/ResultModal.tsx)**
  - モーダル本体に `max-h-[calc(100dvh-1.5rem)] flex flex-col`、ボディに `overflow-y-auto flex-1 min-h-0` を設定し、横画面スマホでもスクロールして全項目を確認できるようにする。
  - KPI グリッドを `grid-cols-1 sm:grid-cols-3` にし、縦画面スマホで数字が潰れないようにする。
- **[src/components/OrderPreviewPanel.tsx](file:///home/antigravity/reona-ym/game-cafe/src/components/OrderPreviewPanel.tsx) / [src/components/ControlPanel.tsx](file:///home/antigravity/reona-ym/game-cafe/src/components/ControlPanel.tsx)**
  - 縦画面（幅 360〜390px）および横画面タブ（幅 280〜310px）でボタンやテキストがはみ出さないか確認し、必要に応じて余白・文字サイズを微調整する。

---

## 4. 動作確認チェックリスト

- [ ] `npm run lint`（`tsc --noEmit`）がエラー 0 で通ること
- [ ] `npm run build`（`vite build`）が成功すること
- [ ] **スマホ縦画面（`390×844` / `375×667`）**: ヘッダー・キャンバス・3タブパネルが1画面に収まり、横スクロールが発生しないこと
- [ ] **スマホ横画面（`844×390` / `667×375`）**: ヘッダーが1行に収まり、キャンバスと3タブパネルがバランスよく表示されること
- [ ] **縦⇔横の回転時**: キャンバスサイズが `ResizeObserver` 経由で即座に再計算され、レイアウト崩れが起きないこと
- [ ] **デスクトップ（`1280×800`）**: 既存レイアウトが維持されていること
- [ ] **リザルトモーダル**: スマホ縦・横の両方で全項目が閲覧・操作できること
