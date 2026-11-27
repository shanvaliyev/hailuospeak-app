FROM busybox:1.37.0-musl@sha256:f6a95d611e0a8780fabdb2aec43e31275b2720dfefa3e41b16835bfc42454478

ARG REVISION
LABEL org.opencontainers.image.revision=$REVISION
RUN case "$REVISION" in *[!0-9a-f]*) exit 1 ;; esac \
    && test "${#REVISION}" -eq 40 \
    && mkdir /www \
    && printf '%s\n' "$REVISION" > /www/revision

USER 65534:65534
CMD ["httpd", "-f", "-p", "127.0.0.1:8080", "-h", "/www"]
