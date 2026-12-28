# ビルド・コンテナ操作ルール

## コンテナツール

- コンテナ操作は Docker コマンドではなく `wslc` コマンドを使う。
- `wslc` には `docker compose` 相当がないため、`wslc build` と `wslc run` を個別に実行する。
- 前提として WSL 2.9.3 以上が必要。`wslc` が見つからない場合は `wsl --update` で更新する。
- バージョン確認: `wslc version`
- Dockerfile は `.docker/Dockerfile` を使う。イメージ名・コンテナ名は汎用の `npm-builder` を使う。

## ビルド手順（PowerShell、リポジトリルートで実行）

```powershell
wslc build -f .docker/Dockerfile -t npm-builder .
wslc run --rm -v C:/work/games/game-cafe:/mnt/host npm-builder sh -c "rm -rf /mnt/host/dist && cp -r /app/dist /mnt/host/dist"
wslc run -d --rm --name npm-builder -p 20080:3000 npm-builder
```

- 2 つ目のコマンドはホストの `dist/` を毎回削除してから、コンテナ内の `/app/dist` をコピーする。
- 3 つ目のコマンドで `npm run dev` がバックグラウンドで起動し続ける。確認 URL は `http://localhost:20080`。
- 起動中のログ確認: `wslc container logs npm-builder`
- 停止: `wslc container stop npm-builder`（`--rm` によりコンテナは自動削除される）
- ソースはイメージ内のものを使うため、ソース変更後は `wslc build` からやり直す。
- `-v` のホストパスはスラッシュ区切りの絶対パスで指定する（バックスラッシュは拒否される）。リポジトリを移動した場合はパスを読み替える。
- 対話シェルで確認したい場合: `wslc run --rm -it npm-builder sh`
- イメージ名・コンテナ名・ホストポート 20080 を固定しているため、別プロジェクトで同時に起動する場合は `wslc container stop npm-builder` で停止してから使う。
