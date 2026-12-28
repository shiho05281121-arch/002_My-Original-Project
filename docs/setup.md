# 本番の準備と公開の手順

`app/` を本番として動かすための手順です。Supabase の準備はアカウントの作成が必要です。画面を見せるだけなら、準備のいらないポートフォリオ版（`portfolio/`）を使ってください。

## 1. Supabase の準備

1. [Supabase](https://supabase.com) で、御社（グリーンライフ株式会社様）の名義の組織とプロジェクトを作る。**Region は Tokyo** を選ぶ（後から変えられません）。プランは **Free** のままにする
2. **SQL Editor** で [supabase/schema.sql](../supabase/schema.sql) の全体を実行する
3. **Authentication** の設定を確認する
   - 「Allow new users to sign up」を**オフ**にする（第1段階は会員登録がないため）
   - 多要素認証の「TOTP（認証アプリ）」が有効になっている
   - **Audit Logs** の「Write audit logs to the database」を**オフ**にする
4. **Project Settings** の API Keys で、Project URL と **publishable** キーを確認し、[app/config.js](../app/config.js) に書く

> **secret キーや service_role キーは、ファイルに書かないでください。** このリポジトリは公開されています。

`supabase/schema.sql` が更新されたときは、SQL Editor でもう一度全体を実行します（何度実行しても、登録済みの情報は残ります）。お知らせの掲載開始日・掲載終了日を使うには、この再実行が必要です。

**Free プランで気をつけること**

- 利用が少ない状態が1週間続くと、プロジェクトが一時停止します。停止中はアプリに情報が表示されないので、Supabase の画面で再開します
- 自動バックアップはありません。写真の元データと、文字情報の台帳を社内で保管してください

## 2. 管理者の追加

1. **Authentication → Users → Add user** で、管理者のメールアドレスと仮のパスワードを登録する（「Auto Confirm User」を有効にする）
2. **SQL Editor** で次を実行する（メールアドレスは書き換える）

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'admin@example.com';
```

3. **登録したら、すぐに本人が** 管理画面（`/admin/`）にログインし、認証アプリを設定する。設定前は、パスワードを知っている人が認証アプリを登録できてしまいます

管理画面にはパスワードの変更機能がありません。パスワードは長く推測されにくいものを管理者ごとに作り、安全な方法で渡してください。

## 3. 担当者の交代

停止（ログイン中でも、すぐに変更できなくなります）:

```sql
update public.admins set active = false
where user_id = (select id from auth.users where email = '退任者のメールアドレス');
```

停止から30日以内に、**Authentication → Users** でその利用者を削除します。新しい担当者は「2. 管理者の追加」の手順で追加します。

## 4. 認証アプリの再設定（機種変更・紛失）

1. 本人から依頼を受ける。紛失の場合は、先に停止する（3の SQL）
2. 本人であることを確認する
3. 次を実行して、古い設定を解除する

```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = '本人のメールアドレス');
```

4. 停止していた場合は `active = true` に戻し、本人がログインして新しい端末で設定する

## 5. Cloudflare Pages で公開

1. Cloudflare で **Workers & Pages → Pages → Git に接続** し、このリポジトリを選ぶ
2. ビルドコマンドは空欄、**出力ディレクトリは `app`** にする
3. 表示された `〇〇.pages.dev` のアドレスを開いて確認する

## 6. 公開前の確認

- [ ] [プライバシーポリシー](privacy_policy.md) の専門家による確認が終わり、【記入】欄を埋めた（`app/privacy.html` も同じ内容に直す）
- [ ] 町名と5区分の対応が確定した
- [ ] アプリ名の商標と同名サービスを確認した
- [ ] [検収の確認項目](acceptance_checklist.md) を実機で確認した
- [ ] `app/index.html` と `app/privacy.html` の `noindex` の行を削除した

## 手元で画面を確認する

```
npx serve app
```

接続先が未設定のときは、「準備中です」と表示されます。
