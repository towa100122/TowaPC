# サイト内容の更新・公開手順

日本語の本文は従来のCSV・Markdownで管理します。英語版は `/en/` に生成されます。英訳は `data/en/content.json` を編集します。NewsとProductsのキーは日本語CSVの `id`、メンバーと協力先は `name`、Historyは元の `date`、追加連絡先は `label` です。Newsに英訳を追加するまでは、英語ページで日本語本文と案内を表示します。閲覧数は日英共通です。

規約・プライバシーポリシーに変更がある場合は、`data/en/terms.md` と `data/en/privacy.md` の参考英訳も見直してください。

TowaPC.comの文章と掲載項目は、この`data`フォルダーで管理します。通常はCSVを直接編集せず、ローカル管理画面を使います。

## ローカル管理画面

```powershell
cd "C:\Users\towa\towapc\TowaPC-repo"
```

その後、次を実行します。

```powershell
bun install --frozen-lockfile
bun run editor
```

ブラウザーで`http://127.0.0.1:4175/`を開きます。管理画面は127.0.0.1だけで待ち受け、外部には公開されません。

1. 左側からNews、Products、サイト基本情報などを選びます。
2. フォームを編集して「保存」を押します。
3. News画像・添付ファイル、Products画像はファイル選択から追加できます。
4. 最後に「保存済みデータを検査」を押します。

画像は`assets/uploads`、News添付ファイルは`files`へ保存されます。Gitのcommitとpushは管理画面から行いません。

## Newsを編集する `news.csv`

| 列 | 内容 |
| --- | --- |
| `id` | URLに使う識別子。半角英小文字、数字、ハイフン。重複不可 |
| `date` | `YYYY.MM.DD`形式の公開日 |
| `tag` | `new`、`important`、`release`、`update` |
| `title` | 見出し |
| `body` | 本文。`\n`またはセル内改行に対応。空行で区切った `### 見出し` と `- 箇条書き` を使える |
| `image` | `/assets/`から始まる画像。不要なら空欄 |
| `links` | 関連リンク。`名前|https://...`、複数は`;;`区切り |
| `attachments` | 添付。`表示名|/files/ファイル名`、複数は`;;`区切り |
| `pinned` | `y`で先頭に固定。空欄で解除 |
| `reading` | 五十音順に使う見出しの読み仮名。空欄なら見出しを使う |

タグの表示は`NEW`、`Important`、`Release`、`Update`です。

```csv
id,date,tag,title,body,image,links,attachments,pinned,reading
example,2026.09.19,update,更新のお知らせ,"本文です。\n次の行です。",/assets/uploads/example.png,"公式ページ|https://example.com/","資料.pdf|/files/example.pdf",,こうしんのおしらせ
```

添付ファイルはNews詳細ページで種類とサイズとともに表示されます。公開ファイルは`files`直下だけを使用でき、`../`を含むパスは検査で拒否されます。

## Productsを編集する `products.csv`

| 列 | 内容 |
| --- | --- |
| `id` | 識別子。半角英小文字、数字、ハイフン |
| `name` | 製品名 |
| `category` | 表示する分類名 |
| `type` | `app`、`web`、`project` |
| `description` | 紹介文 |
| `color` | `pink`、`lavender`、`mint`、`cream`、`peach` |
| `image` | `/assets/`から始まる画像 |
| `links` | 主操作。先頭の`名前|URL`をカードと詳細で使用 |
| `pinned` | `y`で先頭に固定。空欄で解除 |
| `reading` | 五十音順に使う製品名の読み仮名。空欄なら製品名を使う |

閲覧数順は、アクセス解析に同意した訪問者の閲覧をサイト全体で集計して使います。Newsは記事ページ、Productsは製品の詳細を開いた回数です。先頭に固定した項目は引き続き優先します。

### 閲覧数を自動更新する初期設定

1. Google Cloudで **Google Analytics Data API** と **IAM Service Account Credentials API** を有効にします。集計用のサービスアカウントを作り、そのアカウント自身に `Service Account Token Creator` ロールを付け、JSON鍵を発行します。
2. GA4の「管理」→「プロパティのアクセス管理」で、サービスアカウントのメールアドレスを **閲覧者（Viewer）** として追加します。「プロパティの詳細」にある数字のプロパティIDを控えます。
3. GitHubリポジトリの「Settings」→「Secrets and variables」→「Actions」で、Variablesに `GA_PROPERTY_ID`、SecretsにJSON鍵を `GA_SERVICE_ACCOUNT_JSON` として登録します。
4. GitHubでこのリポジトリだけを対象とする fine-grained PAT を作り、リポジトリ権限の **Contents: Read and write** を付けます。ActionsのSecret `CATALOG_PUBLISH_TOKEN` に登録します。ブランチから公開するGitHub Pagesを起動するために使います。
5. GitHubの「Actions」→「Sync catalog views」→「Run workflow」で、`main` を選んで初回を実行します。以後は毎日更新し、集計値に差がある場合だけ公開します。

鍵やトークンはチャットやリポジトリに貼らず、GitHubのSecretsに登録してください。手元で更新する場合は、`GA_PROPERTY_ID` と `analytics.readonly` のアクセストークンを `GA_ACCESS_TOKEN` に設定し、`bun run sync:views` と `bun run sync-pages` を実行します。

管理GUIでは、各項目の「固定表示」で切り替えて保存します。固定した項目はHomeと各一覧で先に表示されます。複数固定した場合はCSVの行順です。

Productsは個別URLを生成せず、一覧カードの「詳細」からポップアップを開きます。主操作には`links`へ入力した名前が表示されます。

ProductsとNewsは、PCで選んだグリッド／リストをページごとにブラウザーに保存します。スマートフォンでは横長のリストで表示します。

## その他のCSV

- `site.csv`: Hero、紹介文、連絡先、About本文
- `history.csv`: Historyの日時・見出し・説明・色。`20XX年`などのテンプレート行もAboutへ表示されます。
- `members.csv`: メンバー
- `partners.csv`: 協力関係
- `contacts.csv`: Contactへ追加する任意リンク

列名と列順は変更しません。CSVはUTF-8で保存します。直接編集する場合、カンマや改行を含むセルはダブルクォートで囲み、セル内の`"`は`""`と書きます。

## 利用規約とプライバシーポリシー

- 利用規約: `terms.md`
- プライバシーポリシー: `privacy.md`

対応するMarkdown記法:

```text
# ページタイトル
## 大見出し
### 小見出し

通常の段落

* 箇条書き
1. 番号付き箇条書き
[表示名](https://example.com/)
```

本文は明示された変更以外で言い換えません。

## 正式URLと旧URL

- Products: `/products/`
- News: `/news/`
- News詳細: `/news/{id}/`

旧`/product/`、`/information/`、`/information/{id}/`には新URLへの静的移動ページが生成されます。サイト内リンクには新URLだけを使います。

## ページ生成と検査

```powershell
bun run format
bun run format:check
bun run sync-pages
bun run check
git diff --check
```

`sync-pages`はCSVとMarkdownから、本文・title・description・canonical・OGPを含む静的HTMLを生成します。生成された各ページの`index.html`を直接編集しません。共通HTMLは`templates/page.html.tmpl`、表示構造は`page-views.js`を編集します。

同時にCSSとJavaScriptの内容からキャッシュ用の版を自動生成し、Import Mapを含むURLへ反映します。更新時にURLの番号を手作業で変更する必要はありません。

## ローカルエディタとプレビュー

ローカルで `bun run editor` を起動すると、ページを選び、一覧を検索して1件ずつ編集できます。「英語版」欄は英訳を編集します。空欄の項目は日本語の設定を使います。規約とプライバシーポリシーの参考英訳は別項目です。「保存」で日英の表示用HTMLも更新し、「保存して検査」では追加で検査を実行します。「ローカルプレビュー」と「英語版プレビュー」で両方を確認できます。

メール・SNSのURLと表示名は「連絡先」の「公式連絡先（メール・SNS）」から編集します。保存先は従来どおり `site.csv` です。「追加の連絡先」は `contacts.csv` を編集します。Historyの「小学校3年生」などは1行で入力すると、スマホ用の改行は表示側で処理されます。

## 本番公開

```powershell
git status --short
git add .
git commit -m "サイトを更新"
git push origin HEAD:main
```

GitHub ActionsとPages公開が完了したら、`https://towapc.com/`でProducts、News、添付、規約、モバイル表示を確認します。
