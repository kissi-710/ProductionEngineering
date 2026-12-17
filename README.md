# 生産工学計算問題ジェネレータ

ソースは `src/` に分けて置き、配布するときは1つの HTML にまとめます。

## 構成

```
src/
  index.html   画面の骨組み
  style.css    見た目
  core.js      問題の生成・正規分布・答えの判定(画面に依存しない)
  ui.js        画面の操作・保存・正規分布表・テーマ
build.js       まとめるスクリプト
dist/          ビルド結果(配るのはこの中の HTML)
original/      分割する前の HTML(控え)
docs/          小テストの文字起こし(スキャン本体の PDF・画像は置かない)
```

## 準備

[Node.js](https://nodejs.org/) だけです。`npm install` は要りません。

## ビルド手順

1. `src/` の中を編集する。
2. `src/index.html` をブラウザで開いて動きを確認する(ダブルクリックで開けます。サーバーは不要です)。
3. このフォルダで次を実行する。

```powershell
node build.js
```

4. `dist/生産工学計算問題ジェネレータ.html` ができます。このファイル1つだけで動きます。

`dist/` はビルドのたびに上書きされるので、直接は編集しないでください。

## まとめ方の決まり

`build.js` は `index.html` の次の2つの書き方を、ファイルの中身に置き換えます。

```html
<link rel="stylesheet" href="style.css">
<script src="core.js"></script>
```

- 属性の順番や追加(`defer`、`type="module"` など)をするとビルドがエラーになります。
- `core.js` は `ui.js` より先に読み込みます。
- `import` / `export` は使いません(ファイルを直接開くと動かなくなるため)。
- JS の中に `</script` と書くときは `<\/script` とします。
- 画像やフォントなどの外部ファイルは埋め込みません。

## 確認した内容

分割直後のビルド結果は、`original/` の HTML とバイト単位で同じでした。次のコマンドで比べられます。

```powershell
fc.exe /b original\生産工学計算問題ジェネレータ.html dist\生産工学計算問題ジェネレータ.html
```

`src/` を編集したあとは、違いが出るのが正常です。
