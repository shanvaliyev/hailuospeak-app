# HailuoSpeak

A shadowing app for Chinese speakers learning English. A learner hears a native sentence, echoes it back, and sees which words landed and which to tune.

## What's in it

- A catalog of lessons grouped by topic and collection, with search, level filters and per-learner progress.
- A practice room: one sentence at a time, the model reading, hold-to-record, and word-by-word feedback.
- A lesson report, a progress page (streak, heatmap, weekly score, stickers, history) and a profile.
- Phone-number sign-in with a texted code. A new number gets an account once the learner has given a name and a level.
- Three free lessons per learner, then a one-off Alipay payment for one, three or twelve months.
- An admin area at `/admin` for lessons, sentences, lesson audio, topics and collections.

## Stack

[Laravel for Rust](https://laravel.com/rust/docs) with Postgres, and an Inertia v3, React 19, TypeScript, Tailwind v4 and shadcn frontend built by Vite Plus. A take is scored inside the app: [wav2vec2](https://huggingface.co/facebook/wav2vec2-base-960h), run by ONNX Runtime, hears which letters the learner said, and the app follows the sentence's words through what it heard.

## Run it

You need Rust, Node 22 or newer and Postgres.

```sh
cp .env.example .env
createdb hailuospeak                  # match DATABASE_URL in .env
npm ci
cargo run -- key:generate
cargo run -- migrate:fresh --seed
cargo run -- speech:install           # the 360 MB speech model, into storage/app/speech
npm run dev                           # app on http://localhost:8000, with Vite and the queue worker
```

Without the speech model the app still works: takes are saved and can be played back, but they have no score.

The seeder creates an admin, `13800138000`. In local development no text is sent: the login page shows the code.

In an Amp orb, `.agents/setup` does all of the above and `amp orb services ensure` starts the app.

## Configuration

`.env.example` lists every variable. The ones this app adds:

| Variable | Purpose |
| --- | --- |
| `HF_ENDPOINT` | Where `speech:install` reaches Hugging Face. Mainland China needs a mirror such as `https://hf-mirror.com`. |
| `ALIYUN_ACCESS_KEY_ID`, `ALIYUN_ACCESS_KEY_SECRET`, `ALIYUN_SMS_SIGN_NAME`, `ALIYUN_SMS_TEMPLATE_CODE` | Send sign-in codes through Aliyun SMS. Without them codes go to the framework's SMS sender (`SMS_SENDER`, the log by default). |
| `ALIPAY_APP_ID`, `ALIPAY_SELLER_ID`, `ALIPAY_APP_PRIVATE_KEY`, `ALIPAY_PUBLIC_KEY`, `ALIPAY_GATEWAY` | Alipay page payments. Without them plans are listed but can't be bought. |

To make someone an admin, set their `role` to `admin` in the `users` table.

### Audio storage

Lesson audio and learner recordings use Laravel's default disk (`local` unless configured). For a private Aliyun OSS bucket, set `FILESYSTEM_DISK=s3` in the deployment environment and configure the `AWS_*` variables shown in `.env.example`. Use Aliyun RAM credentials with permission to list, read, write and delete audio. Playback stays behind the app's authenticated routes.

The example uses the [S3-compatible endpoint](https://www.alibabacloud.com/help/en/oss/developer-reference/use-aws-sdks-to-access-oss) for ECS in Shenzhen. Outside that network, use `https://s3.oss-cn-shenzhen.aliyuncs.com`. Before switching disks, copy any existing `lessons/` and `recordings/` directories from `storage/app/private/` to the bucket root, keeping their paths intact.

## Checks

```sh
cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
npm run types:check && npm run check && npm run build
```

## Layout

- `src/routes/` lists every URL; `src/http/handlers/` holds one module per resource.
- `src/models/` holds the models; `src/actions/` the multi-step writes (saving a take, completing a payment).
- `src/support/` holds audio decoding, scoring, activity (streaks and the heatmap) and the catalog view of lessons.
- `src/services/` holds the speech model and wraps Aliyun SMS, Alipay and sign-in codes.
- `resources/js/pages/` mirrors the Inertia page names; shared pieces live in `resources/js/components/`.
