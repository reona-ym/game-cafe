# ビルド・コンテナ操作ルール

## 共通ルール

- コンテナ操作は Docker コマンドではなく `wslc` コマンドを使う。
- ドキュメント・会話・計画は日本語で書く。
- 前提として WSL 2.9.3 以上が必要。`wslc` が見つからない場合は `wsl --update` で更新する。
- バージョン確認: `wslc version`
- Dockerfile は `.docker/Dockerfile` を使う。
- 以下のコマンドは PowerShell、リポジトリルート（`C:\work\games\game-cafe`）で実行する。
- `-v` のホストパスはスラッシュ区切りの絶対パスで指定する（バックスラッシュは拒否される）。リポジトリを移動した場合はパスを読み替える。
- PC 負荷が高いと `wslc` が `エラーを特定できません (E_FAIL)` を返したりハングする。長時間かかる `wslc build` や初回の `wslc run` は無理に連続リトライせず、ユーザーに実行を依頼してよい。
- ユーザーによるゲーム実装の未コミット変更（`index.html`、`src/...` など）を勝手に revert・上書きしない。

## 名前とポート（固定）

| 種類 | 名前 | 用途 |
| --- | --- | --- |
| イメージ | `npm-builder` | 依存関係インストール済みの Node.js 環境 |
| 開発用コンテナ | `npm-builder-dev` | Vite 開発サーバ（常設、`--rm` なし） |
| ビルド用コンテナ | `npm-builder-build` | `dist` 生成用（ワンショット、`--rm`） |
| ホスト確認 URL | `http://localhost:20080` | コンテナ内 3000 番へ転送 |

## 1. 開発中（`npm run dev`）

### 起動（初回・コンテナ削除後）

```powershell
wslc run -d --name npm-builder-dev -e VITE_USE_POLLING=true -p 20080:3000 -v C:/work/games/game-cafe/src:/app/src npm-builder
```

- ホストの `src` を `/app/src` にバインドマウントする。マウントは `src` のみ。
- `src` 配下の編集は Vite の HMR で反映されるため、編集のたびにコンテナ再起動は不要。
- Windows のバインドマウントではファイル変更通知が届きにくいため、`VITE_USE_POLLING=true` でポーリング監視を有効にする。この環境変数を外さない。
- `--rm` は付けない。停止してもコンテナを残すことで `wslc restart npm-builder-dev` を再開に使えるようにする。
- Vite の起動には数秒〜十数秒かかることがある。HTTP 確認は `Start-Sleep` を長くとらず、短い間隔で数回リトライする。

### 操作

```powershell
wslc container logs npm-builder-dev
wslc restart npm-builder-dev
wslc container stop npm-builder-dev
wslc container remove npm-builder-dev
```

- `wslc restart npm-builder-dev` は Vite プロセスを再起動したいとき（停止後の再開やサーバ異常時）に使う。ソース変更の反映目的では使わない。
- 停止中の `npm-builder-dev` を再開するときは `wslc restart npm-builder-dev` を使う。同名コンテナが残っているため `wslc run` を再実行すると名前衝突で失敗する。削除した場合のみ `wslc run` で作り直す。
- `wslc container logs` は PowerShell で `Select-Object -Last` と組み合わせると NativeCommandError 扱いで中断することがある。`2>&1 | Out-String` を挟む。
- 検証などで `src` のファイルを一時変更した場合は、必ず元に戻す（コミット済みの内容へ戻す）。

### イメージの更新

`package.json`、`vite.config.ts`、`index.html`、`tsconfig.json` など `src` 以外を変更した場合は、イメージ再ビルドとコンテナ再作成が必要。既存コンテナは古いイメージのまま動く。

```powershell
wslc build -f .docker/Dockerfile -t npm-builder .
wslc container stop npm-builder-dev
wslc container remove npm-builder-dev
wslc run -d --name npm-builder-dev -e VITE_USE_POLLING=true -p 20080:3000 -v C:/work/games/game-cafe/src:/app/src npm-builder
```

## 2. イメージのビルド

初回または `package.json` などの変更時のみ実行する。

```powershell
wslc build -f .docker/Dockerfile -t npm-builder .
```

- Dockerfile は依存インストール＋`COPY . .`＋`CMD ["npm", "run", "dev"]`。イメージビルド時に `npm run build` は行わない（`dist` はビルド用コンテナで作る）。
- `wslc build` は PowerShell 上で stderr 出力が赤いエラーとして表示されることがあるが、成功している場合がある。`$LASTEXITCODE` で判定する。

## 3. 完成時（`dist` 生成）

ホストの `src` と `dist` をマウントし、`npm-builder-build` をワンショット実行する。

```powershell
wslc run --rm --name npm-builder-build -v C:/work/games/game-cafe/src:/app/src -v C:/work/games/game-cafe/dist:/app/dist npm-builder npm run build
```

- コンテナ内 `/app/dist` はホストの `dist` に直結するため、コマンド終了時点でホストに `dist` が生成されている。`/mnt/host` へ `cp` する旧手順は使わない。
- イメージ内のソースはスナップショットなので、最新ソースでビルドするため必ずホストの `src` をマウントする。
- 開発用コンテナ `npm-builder-dev` は起動したままで実行してよい（ポート競合なし）。
- 終了後、`wslc container list --all` に `npm-builder-build` が残っていないことを確認する（`--rm` で自動削除される）。
- ホストに `dist` ディレクトリが無く、マウント時に自動作成されない場合は、事前に `New-Item -ItemType Directory -Force dist` を実行する。

## 4. `.env` について

- `.dockerignore` で `.env*` を除外しているため、API キーなどが必要になった場合は開発・ビルドの `wslc run` に `-e` または `--env-file` を追加する。

## 5. コミット時の注意

- ユーザーのゲーム実装変更（`index.html`、`src/**` など）を混ぜないよう、`git add` は対象ファイルを明示的に指定する。
