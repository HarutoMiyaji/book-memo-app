# 開発環境と開発フロー

このプロジェクト（および今後作るアプリ）の標準的な開発方法をまとめる。

- 技術: Expo（React Native）＋ TypeScript
- 機材: Mac（持ち歩き）、iPhone（持ち歩き）、Windows（家で常時起動）
- 方針: 「どこにいても、コードを直して iPhone で確かめられる」こと

---

## 0. 当面の開発方法（Remote Control ＋ Expo Go）

Apple Developer Program に登録するまでは、開発用ビルドを使わず **Expo Go** で開発する。

### 構成

```
iPhone の Claude アプリ ──Remote Control──▶ Mac（または家の Windows）の Claude Code
                                             └ npx expo start（開発サーバー）
iPhone の Expo Go ───────────────────────────▶ 開発サーバーに接続して動作確認
```

### 手順

1. Mac（または Windows）でこのリポジトリのフォルダに移動し、Remote Control を起動する。
   ```bash
   claude remote-control
   ```
   （Claude デスクトップアプリの場合は設定 → Claude Code → Remote Control からフォルダを共有）
2. iPhone の Claude アプリから、そのセッションを開いて指示する。
3. 開発サーバーを起動する（Claude に頼んでもよい）。
   - 同じ Wi-Fi にいるとき:
     ```bash
     npm run start:go
     ```
   - 外出先など、iPhone と別のネットワークにいるとき（トンネル経由）:
     ```bash
     npm run start:go:tunnel
     ```
4. 表示された QR コード（または `exp://` の URL）を iPhone のカメラで読み、Expo Go で開く。
   - Remote Control 越しで QR が見づらいときは、表示された `exp://...` の URL を Claude に教えてもらい、
     Expo Go の「Enter URL manually」に入力する。
5. コードが変わると Expo Go の画面に自動で反映される。

### 注意点

- `expo-dev-client` が入っているため、`npx expo start` だけだと開発用ビルド向けに起動する。Expo Go では必ず
  `--go` 付き（`npm run start:go`）で起動する。
- **Expo Go に入っていないネイティブ機能は使えない。** この期間は Expo Go 同梱のモジュールだけで作る。
  - 使える: expo-sqlite、expo-camera（バーコード読み取り含む）、ローカル通知、react-native-reanimated、
    react-native-gesture-handler、react-native-skia など
  - 使えない: 日本語 OCR（ML Kit / Vision）などの独自ネイティブモジュール → 開発用ビルドに移行してから実装する
  - 使えるかどうかは、追加前に Expo のドキュメントで「Expo Go」対応の記載を確認する。
- Expo Go は最新の Expo SDK にしか対応しない。App Store の Expo Go が対応する SDK とこのプロジェクトの
  SDK（`package.json` の `expo`）がずれたら、SDK を上げる。
- 開発サーバーを動かすマシン（Mac / Windows）が起動している必要がある。外出先から使うなら、家の Windows を
  スリープしない設定にして Remote Control を起動しておく。

---

## 1. まず理解しておくこと：アプリの「2つの層」

Expo のアプリは、2つの層でできている。

```
┌────────────────────────────────────────────┐
│ JavaScript 層（あなたが書くコードの大半）          │  ← ネット越しに差し替え可能
│   画面、ロジック、文言、スタイル、画像など            │     （Fast Refresh / EAS Update）
├────────────────────────────────────────────┤
│ ネイティブ層（Swift / Kotlin で書かれた部分）       │  ← 差し替え不可。
│   カメラ、OCR、SQLite、通知、Skia描画などの「機能」 │     変えるにはビルドし直してインストール
└────────────────────────────────────────────┘
```

- **Expo Go** は「よく使うネイティブ機能を詰め合わせた、共通のネイティブ層」アプリ。JS 層だけを読み込んで動かす。
- **開発用ビルド（development build）** は「このアプリ専用のネイティブ層」を入れたアプリ。中身の仕組みは Expo Go と同じで、JS 層を読み込んで動かす。

### 「ネイティブのライブラリを追加したとき」とは

npm で追加するライブラリには2種類ある。

| 種類 | 例 | 追加したとき |
|---|---|---|
| JS だけのライブラリ | 日付処理（date-fns）、状態管理（zustand）、FSRS の計算ライブラリ | **そのまま反映される**。ビルド不要 |
| ネイティブコードを含むライブラリ | expo-sqlite、expo-camera、OCR、react-native-skia、通知 | ネイティブ層が変わるので **開発用ビルドを作り直して入れ直す** |

ほかにビルドし直しが必要なのは次のとき。

- `app.json` のネイティブ設定を変えたとき（アプリ名、アイコン、カメラ利用許可の説明文、プラグインなど）
- Expo SDK のバージョンを上げたとき

**目安**: プロジェクトの序盤（使う機能を揃える時期）に数回、その後は月に1回あるかどうか。
本アプリの場合、最初に SQLite・カメラ・OCR・Skia・通知などをまとめて入れてからビルドすれば、その後はほぼ JS の変更だけで進められる。

### ビルドし直しが必要かどうかの判定

`app.json` の `runtimeVersion` を `fingerprint` にしてある。ネイティブ層に影響する変更があるとフィンガープリント（ネイティブ層の指紋）が変わる。

- 変わっていない → EAS Update で配信した新しい JS がそのまま開発用ビルドで動く
- 変わった → 古い開発用ビルドには配信されない（壊れたアプリが届かないようになっている）。新しくビルドする

---

## 2. 必要なアカウント

| アカウント | 用途 | 費用 |
|---|---|---|
| GitHub | コード置き場、自動チェック、EAS Update の自動実行 | 無料 |
| Expo（expo.dev） | クラウドビルド（EAS Build）、ネット越しの配信（EAS Update） | 無料枠あり（個人開発なら当面無料の想定。最新の料金ページで確認すること） |
| Apple Developer Program | iPhone への開発用ビルドのインストール、App Store 公開 | 年 99 ドル |
| Google Play Console | Android 版の公開（必要になってから） | 初回 25 ドル |

> Apple Developer Program に入る前でも、Mac から `npx expo run:ios --device` で無料の Apple ID を使って自分の iPhone に入れることはできる（ただし7日で期限切れになり、入れ直しが必要）。

---

## 3. 各機材のセットアップ

### 3.1 Mac（メインの開発機）

1. **Xcode** を App Store からインストールし、一度起動して追加コンポーネントを入れる。
   - Xcode → Settings → Components から iOS シミュレータを入れる。
2. **Homebrew** をインストール（https://brew.sh の手順どおり）。
3. **Node.js（LTS）** を入れる。バージョン管理ツール経由がおすすめ。
   ```bash
   brew install fnm
   ```
   ```bash
   fnm install --lts && fnm default lts-latest
   ```
   ```bash
   echo 'eval "$(fnm env --use-on-cd --shell zsh)"' >> ~/.zshrc && source ~/.zshrc
   ```
   `which node` が `/usr/local/bin/node` 以外（fnm の場所）を指していれば成功。
   すでに公式インストーラーで Node.js を入れている場合も、そのままで fnm 側が優先される。
4. **Git** と **Watchman**（ファイル変更の監視を速くする）
   ```bash
   brew install git watchman
   ```
5. **EAS CLI**: インストール不要。`npx eas-cli@latest <コマンド>` で毎回最新版を使う（Expo 推奨）。
   短く `eas` と打てるように別名を登録しておく。
   ```bash
   echo "alias eas='npx eas-cli@latest'" >> ~/.zshrc && source ~/.zshrc
   ```
   > `npm install -g eas-cli` は、Node.js を公式インストーラーで入れている場合（`/usr/local` に入っている場合）、
   > `EACCES: permission denied` になる。`sudo` で入れるのは避けること。
6. **エディタ**: VS Code ＋ 拡張機能「Expo Tools」（リポジトリを開くとおすすめに出る）
7. **Claude Code**（ターミナル版またはデスクトップアプリ）

### 3.2 iPhone

1. **開発者モードをオンにする**: 設定 → プライバシーとセキュリティ → デベロッパモード（開発用ビルドを初めて入れた後に表示される）。
2. **Claude アプリ**: 外出先からクラウドの Claude Code を使う。
3. 開発用ビルド本体は、後述の「初回だけの準備」でインストールする。

### 3.3 Windows（家の常時起動マシン・任意）

最初はなくても困らない。外出先から「家のマシンで重い作業をさせたい」ときに使う。

1. **Node.js（LTS）** と **Git for Windows** を入れる（`winget install OpenJS.NodeJS.LTS Git.Git`）。
2. **Claude Code** を入れ、Remote Control を有効にする（外出先の Claude アプリから家の Windows で作業させられる）。
3. **Tailscale**（無料の VPN）を Windows・iPhone・Mac に入れて同じアカウントでログインする。
   外出先の iPhone から、家の Windows で動かしている開発サーバーに直接つなげるようになる。
4. （任意）Android Studio を入れれば Android エミュレータでの確認もできる。
5. スリープしない設定にしておく（設定 → システム → 電源）。

> Windows では iOS のビルドやシミュレータは動かない。iOS 向けビルドは EAS Build（クラウド）が担当するので問題ない。

---

## 4. 初回だけの準備（Mac で行う）

```bash
git clone https://github.com/HarutoMiyaji/book-memo-app.git
```
```bash
cd book-memo-app && npm install
```

### 4.1 Expo プロジェクトとひも付ける

```bash
eas login
```
```bash
eas init
```
```bash
eas update:configure
```

- `eas init` で `app.json` に `extra.eas.projectId` が追加される。
- `eas update:configure` で `app.json` に `updates.url` が追加される。
- この2つの変更はコミットしてプッシュする。

### 4.2 アプリの ID を決める

`app.json` の `ios.bundleIdentifier` と `android.package` が仮の値（`com.example.bookmemo`）になっている。
公開時に変更できないので、自分のドメインや GitHub 名を使った値（例: `io.github.harutomiyaji.bookmemo`）に決めて書き換える。

### 4.3 iPhone を登録して開発用ビルドを作る

```bash
eas device:create
```
表示された QR コードを iPhone のカメラで読み、プロファイルをインストールする（iPhone の UDID が登録される）。

```bash
eas build --profile development --platform ios
```

- 初回は証明書などを作るか聞かれるので、すべて EAS に任せてよい（Apple ID でログインを求められる）。
- 15〜20分ほどでクラウドでのビルドが終わり、インストール用の QR コード / URL が表示される。iPhone で開いてインストール。
- シミュレータ用が欲しいときは `--profile development-simulator`。

### 4.4 GitHub Actions に Expo のトークンを登録する

1. expo.dev → Account settings → Access tokens でトークンを作成。
2. GitHub のリポジトリ → Settings → Secrets and variables → Actions → New repository secret
   - Name: `EXPO_TOKEN`
   - Value: 作成したトークン

これで、どのブランチにプッシュしても `.github/workflows/eas-update.yml` が自動で EAS Update を実行するようになる。

---

## 5. 普段の開発フロー

### A. Mac で腰を据えて開発

```bash
npx expo start
```

- `i` キーでシミュレータが起動。iPhone の開発用ビルドからも、同じ Wi-Fi なら一覧に出てくる。
- コードを保存すると即座に画面へ反映される（Fast Refresh）。
- 作業を終える前に `npm run check`（lint と型チェック）。

### B. 外出先から（Mac も家のマシンも使わない）

```
iPhone の Claude アプリ
  └→ クラウドの Claude Code に指示（コード修正・型チェック・Web版で画面確認）
       └→ GitHub にプッシュ
            └→ GitHub Actions が EAS Update を自動実行（数分）
                 └→ iPhone の開発用ビルドを開く
                      → 「Extensions」タブ → EAS Update のブランチ一覧から選ぶ
                      → 最新の版が動く
```

- ネイティブ層を変えていない限り、ビルドなしで実機確認まで完結する。
- ネイティブのライブラリを追加した場合は、新しい開発用ビルドが必要。外出先でも
  `eas build` を GitHub Actions から動かす、または Mac に戻ってから実行する。

### C. 外出先から家の Windows を使う（任意）

- Claude アプリから Remote Control で家の Windows の Claude Code に作業させる。
- Windows で `npx expo start` を動かし、Tailscale 経由で iPhone の開発用ビルドから接続する
  （開発用ビルドの画面で `http://<WindowsのTailscale IP>:8081` を入力）。
- B と違い、保存のたびに即反映される（EAS Update の数分待ちがない）。

---

## 6. 新しいアプリを作るとき（テンプレートとして使う）

このリポジトリの構成を、今後のアプリの標準テンプレートとする。安定したらテンプレート用リポジトリに切り出す予定。

テンプレートに含まれるもの:

| ファイル | 役割 |
|---|---|
| `app.json` | アプリ設定。`runtimeVersion: fingerprint` で安全に EAS Update できる |
| `eas.json` | ビルドの種類（development / development-simulator / preview / production） |
| `.github/workflows/ci.yml` | プッシュ時に lint と型チェック |
| `.github/workflows/eas-update.yml` | プッシュ時に EAS Update（ブランチ名ごと） |
| `CLAUDE.md` / `AGENTS.md` | Claude に守ってほしい開発ルール |
| `eslint.config.js`, `tsconfig.json` | lint・型チェック設定 |

新しいアプリを始める手順（切り出し後）:

1. テンプレートリポジトリから新しいリポジトリを作る
2. `package.json` の `name`、`app.json` の `name` / `slug` / `scheme` / `bundleIdentifier` / `package` を変更
3. 「4. 初回だけの準備」を実行

---

## 7. よくある疑問

**Q. Expo Go ではダメなの？**
序盤の画面づくりだけなら Expo Go でも動く。ただし OCR や Skia など Expo Go に入っていない機能を使い始めた時点で開発用ビルドが必要になり、EAS Update でネット越しに確認する流れも開発用ビルドが前提。最初から開発用ビルドに統一したほうが迷わない。

**Expo Go で動かす方法**（開発用ビルドがまだないとき）

1. iPhone に App Store から「Expo Go」を入れる（SDK 58 対応版）。
2. PC で次を実行し、表示された QR コードを iPhone のカメラで読む。
   ```bash
   npm run start:go
   ```
   - `expo-dev-client` が入っているため、素の `npx expo start` だと開発用ビルド向けの QR になる。`--go` で Expo Go 向けに切り替えている。
   - 同じ Wi-Fi にいない（外出先など）ときは `npm run start:go:tunnel`。
3. ネイティブ機能（OCR・Skia など Expo Go に無いもの）を入れた時点で Expo Go では動かなくなる。そこからは開発用ビルドを使う。

**Q. EAS Update の更新が iPhone に来ない**
- GitHub Actions の「EAS Update」が成功しているか確認。
- ネイティブ層が変わっていて（フィンガープリントが違う）、今の開発用ビルドとは互換性がない可能性がある → `eas build --profile development --platform ios` で作り直す。

**Q. クラウドの Claude Code で `npx expo install` が失敗する**
ネットワーク制限で Expo のサーバーに接続できないため。`EXPO_OFFLINE=1 npx expo install <パッケージ>` で実行する（CLAUDE.md にも記載）。
