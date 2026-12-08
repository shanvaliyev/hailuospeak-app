FROM docker.1ms.run/library/python:3.11-slim AS base

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_HTTP_TIMEOUT=300 \
    UV_DEFAULT_INDEX=https://mirrors.aliyun.com/pypi/simple/ \
    PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/

RUN sed -i \
    -e 's|http://deb.debian.org/debian|https://mirrors.ustc.edu.cn/debian|g' \
    -e 's|http://security.debian.org/debian-security|https://mirrors.ustc.edu.cn/debian-security|g' \
    /etc/apt/sources.list.d/debian.sources

RUN apt-get update -o Acquire::Retries=5 -qq && \
    apt-get install -o Acquire::Retries=5 --no-install-recommends -y ffmpeg git libgomp1 && \
    rm -rf /var/lib/apt/lists /var/cache/apt/archives

RUN pip install --no-cache-dir uv

COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev

COPY . .

EXPOSE 8000

CMD ["uv", "run", "fastapi", "run", "main.py", "--host", "0.0.0.0", "--port", "8000"]
