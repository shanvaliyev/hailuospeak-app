# HailuoSpeak

An English shadowing app with Chinese translations. A learner hears a native sentence, echoes it back, and sees which words landed and which to tune.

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

## Configuration

`.env.example` lists every variable. The ones this app adds:

| Variable | Purpose |
| --- | --- |
| `HF_ENDPOINT` | If `speech:install` can't reach Hugging Face, set a mirror such as `https://hf-mirror.com`. |
| `ALIYUN_ACCESS_KEY_ID`, `ALIYUN_ACCESS_KEY_SECRET`, `ALIYUN_SMS_SIGN_NAME`, `ALIYUN_SMS_TEMPLATE_CODE` | Send sign-in codes through Aliyun SMS. Without them codes go to the framework's SMS sender (`SMS_SENDER`, the log by default). |
| `ALIPAY_APP_ID`, `ALIPAY_SELLER_ID`, `ALIPAY_APP_PRIVATE_KEY`, `ALIPAY_PUBLIC_KEY`, `ALIPAY_GATEWAY` | Alipay page payments. Without them plans are listed but can't be bought. |

To make someone an admin, set their `role` to `admin` in the `users` table.

### Audio storage

Lesson audio and learner recordings use Laravel's default disk (`local` unless configured). For a private Aliyun OSS bucket, set `FILESYSTEM_DISK=s3` in the deployment environment and configure the `AWS_*` variables shown in `.env.example`. Use Aliyun RAM credentials with permission to list, read, write and delete audio. Playback stays behind the app's authenticated routes.

Set `AWS_DEFAULT_REGION` to the bucket's region ID. For `AWS_ENDPOINT`, use the [S3-compatible endpoint](https://www.alibabacloud.com/help/en/oss/developer-reference/use-aws-sdks-to-access-oss): `https://s3.oss-<region>-internal.aliyuncs.com` on the private network or `https://s3.oss-<region>.aliyuncs.com` elsewhere. Replace `<region>` with the same ID.

Before switching disks, copy any existing `lessons/` and `recordings/` directories from `storage/app/private/` to the bucket root, keeping their paths intact.

## Production on Aliyun

Push to `main` to deploy after both CI jobs pass. GitHub sends the binary, `public/` and `resources/views/` to private OSS. Cloud Assistant runs [activate.sh](deploy/activate.sh) on ECS. It verifies the archive and speech model, migrates the database, switches `current` and restarts the service. If `/up` fails, it restores the previous binary and assets. **Migrations aren't rolled back**, so keep them compatible with the previous release.

### One-time setup

1. Put a new Ubuntu 24.04 x86-64 ECS and a new PostgreSQL RDS instance in the same VPC. Allow the ECS private IP to reach RDS. Create `hailuospeak` and a login that owns only that database. Don't seed production.
2. Reuse the private audio bucket. Attach `hailuospeak-ecs` to the instance. Give it `oss:GetObject` on `releases/hailuospeak/*` and permission to list, read, write and delete only under `lessons/` and `recordings/`. Leave legacy audio untouched.
3. Install `ossutil` 2.2.1 or newer, `jq`, Caddy and the Cloud Assistant agent on ECS. Create a `hailuospeak` system user with a home directory. Give it ownership of `/opt/hailuospeak` with `releases/` and `shared/storage/` inside. Install [the unit](deploy/hailuospeak.service) under `/etc/systemd/system/`, run `systemctl daemon-reload` and `systemctl enable hailuospeak`. In `visudo`, allow `hailuospeak ALL=(root) NOPASSWD: /usr/bin/systemctl restart hailuospeak.service`.
4. Install `deploy/activate.sh` as `/usr/local/bin/hailuospeak-deploy` (0755). Save a Cloud Assistant shell command with custom parameters enabled, timeout 900 seconds: `exec /usr/local/bin/hailuospeak-deploy BUCKET_NAME '{{revision}}' '{{checksum}}'`. Replace `BUCKET_NAME` with the private bucket name. The workflow runs this command as `hailuospeak`.

Both downloads and audio use temporary credentials from the instance role. Install [the S3 credential helper](deploy/oss-credentials.sh) as `/usr/local/bin/hailuospeak-oss-credentials` (0755). Set up these files in the `hailuospeak` user's home directory, replacing `<region>` with the deployment job's `ALIBABA_CLOUD_REGION_ID`:

```ini
# ~/.ossutilconfig for release downloads with hardened ECS metadata
[default]
mode = Ali-EcsRamRole
region = <region>
endpoint = https://oss-<region>-internal.aliyuncs.com
```

```ini
# ~/.aws/config for the S3 SDK used by Laravel
[default]
credential_process = /usr/local/bin/hailuospeak-oss-credentials
request_checksum_calculation = when_required
```

### App settings live on ECS

Each release links to **`/opt/hailuospeak/shared/.env`** and `shared/storage/`. In a private interactive terminal on ECS, use `sudo -u hailuospeak nano /opt/hailuospeak/shared/.env`. Uncomment and fill in only the settings you need. Never paste secrets into a saved Cloud Assistant command or GitHub. Once the first release is installed, restart the app after edits with `sudo systemctl restart hailuospeak.service`.

On a new server, start from `.env.example` and make the file readable only by `hailuospeak` (0600). Preserve the existing key and database URL on subsequent deploys.

- Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://hailuospeak.com` and `LOG_LEVEL=info`. Generate `APP_KEY` once as `base64:` followed by the output of `openssl rand -base64 32`. Keep a secure backup.
- Set `DATABASE_URL=postgres://USER:PASSWORD@PRIVATE_RDS_HOST:5432/hailuospeak` with URL-encoded credentials. Keep `DB_CONNECTION=postgres` and `SESSION_DRIVER=database`.
- Set `FILESYSTEM_DISK=s3`, `AWS_BUCKET`, `AWS_DEFAULT_REGION` and `AWS_ENDPOINT` for audio. Leave the AWS access keys unset so the SDK uses the instance role. Set `HF_ENDPOINT=https://hf-mirror.com` for the initial model download. Later deploys verify the cached file.
- Supply the four `ALIYUN_*` SMS settings before testing sign-in and the `ALIPAY_*` settings before accepting payments.

### GitHub needs only repository variables

Under **Settings → Secrets and variables → Actions → Variables**, set `ALIYUN_OIDC_PROVIDER_ARN`, `ALIYUN_ROLE_ARN`, `OSS_BUCKET`, `ECS_COMMAND_ID`, then `ECS_INSTANCE_ID` last to enable deploys. No GitHub environment or long-lived cloud keys are required.

Trust GitHub's OIDC issuer `https://token.actions.githubusercontent.com`, audience `sts.aliyuncs.com`, and only this repository's `main` branch subject. Use the `sub_claim_prefix` from `gh api repos/{owner}/{repo}/actions/oidc/customization/sub` followed by `:ref:refs/heads/main`. Anyone who can push to `main` can deploy.

Grant the deploy role `oss:PutObject` and `oss:AbortMultipartUpload` only on `releases/hailuospeak/*` so `ossutil` can upload releases and discard unfinished parts on failure. Grant `ecs:InvokeCommand` on the saved command and new instance with `ecs:CommandRunAs` set to `hailuospeak`, and `ecs:DescribeInvocationResults` to check completion.

Check `journalctl -u hailuospeak` and test locally on ECS before cutover. Keep [the Caddyfile](deploy/Caddyfile) inactive until the domains are ready to move. Only Caddy needs public ports 80 and 443; the app listens on loopback.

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
