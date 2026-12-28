# game-cafe

カフェ運営ゲームのプロジェクトです。ゲームを実装し、完成後に `dist` を生成することを目標にしています。

開発・ビルドには Docker ではなく `wslc` を使います。このリポジトリでは Windows ホストの `src` をコンテナにマウントし、Vite の開発サーバと本番ビルドを実行します。

## 前提

- WSL 2.9.3 以上が必要です。
- `wslc` が見つからない場合は PowerShell で `wsl --update` を実行して更新します。
- バージョン確認:

  ```powershell
  wslc version
  ```

- 以下のコマンドはすべて PowerShell で、リポジトリのルート（`C:\work\games\game-cafe`）から実行します。

## 名前とポート

| 種類 | 名前 | 用途 |
| --- | --- | --- |
| イメージ | `npm-builder` | 依存関係をインストール済みの Node.js 環境 |
| 開発用コンテナ | `npm-builder-dev` | Vite の開発サーバを常設で起動 |
| ビルド用コンテナ | `npm-builder-build` | `dist` を生成するワンショット実行 |
| 開発サーバ URL | `http://localhost:20080` | コンテナ内の 3000 番ポートへ転送 |

## 初回のイメージビルド

初回、または `package.json` や `vite.config.ts` などを変更したときだけ実行します。

```powershell
wslc build -f .docker/Dockerfile -t npm-builder .
```

PC の負荷状況によっては時間がかかることがあります。

## 開発中の手順

### 開発用コンテナを起動する（初回・コンテナ削除後）

```powershell
wslc run -d --name npm-builder-dev -e VITE_USE_POLLING=true -p 20080:3000 -v C:/work/games/game-cafe/src:/app/src npm-builder
```

ブラウザで `http://localhost:20080` を開くとゲームを確認できます。

- ホストの `src` は `/app/src` にマウントされています。
- `src` 配下を編集すると Vite の HMR で自動的に反映されます。編集のたびにコンテナを再起動する必要はありません。
- Windows のバインドマウントではファイル変更通知が届きにくいため、環境変数 `VITE_USE_POLLING=true` でポーリング監視を有効にしています。付けたままにしてください。

### 起動中の操作

```powershell
# ログを見る
wslc container logs npm-builder-dev

# Vite プロセスを再起動する（停止後の再開やサーバ異常時）
wslc restart npm-builder-dev

# 停止する（コンテナは残る）
wslc container stop npm-builder-dev

# 削除する（停止後に実行）
wslc container remove npm-builder-dev
```

- 停止中のコンテナを再開するときは `wslc restart npm-builder-dev` を使います。同名コンテナが残っているため、`wslc run` を再実行すると名前の衝突で失敗します。
- `wslc restart` は Vite プロセスの再起動用です。ソース変更の反映目的では使いません。

### イメージを更新したとき

`package.json`、`vite.config.ts`、`index.html` など `src` 以外を変更した場合は、イメージを再ビルドしたうえで開発用コンテナを作り直します。既存コンテナは古いイメージのまま動くためです。

```powershell
wslc build -f .docker/Dockerfile -t npm-builder .
wslc container stop npm-builder-dev
wslc container remove npm-builder-dev
wslc run -d --name npm-builder-dev -e VITE_USE_POLLING=true -p 20080:3000 -v C:/work/games/game-cafe/src:/app/src npm-builder
```

## 完成時の手順（`dist` 生成）

完成したら、ホストの `src` と `dist` をマウントしてワンショットのビルドコンテナを実行します。

```powershell
wslc run --rm --name npm-builder-build -v C:/work/games/game-cafe/src:/app/src -v C:/work/games/game-cafe/dist:/app/dist npm-builder npm run build
```

- コンテナ内の `/app/dist` はホストの `dist` に直結しているため、コマンド終了時点でホストの `dist/index.html` などが生成されています。
- ビルドコンテナは `--rm` により終了時に自動削除されます。
- 開発用コンテナ `npm-builder-dev` を起動したままでも実行できます（ポート競合はありません）。
- 最新のソースでビルドするため、必ずホストの `src` をマウントします。
- ホストに `dist` ディレクトリが無く、マウント時に作成されない場合は、事前に次を実行します。

  ```powershell
  New-Item -ItemType Directory -Force dist
  ```

## 注意

- `-v` のホストパスはスラッシュ区切りの絶対パスで指定します（バックスラッシュは拒否されます）。リポジトリを移動した場合はパスを読み替えてください。
- `.dockerignore` で `.env*` を除外しています。API キーなど環境変数が必要になった場合は、`wslc run` に `-e` または `--env-file` を追加してください。
- `wslc build` や初回の `wslc run` は時間がかかることがあります。AI エージェントから作業を依頼された場合は、ユーザー側でコマンドを実行してください。
- `wslc` はプレビュー機能で、PC 負荷が高いと `エラーを特定できません (E_FAIL)` やハングが起きることがあります。その場合は無理に連続実行せず、PC を休ませるか再起動してから再試行してください。
