# leesbaar with the Dutch LiNT helper, for CI and for anyone without Python set up:
#
#   docker build -t leesbaar .
#   docker run --rm -v "$PWD:/work" leesbaar out --lint
#
# The folder mounted at /work is the project; paths and leesbaar.config.json are read from there.
# The image holds Node, leesbaar, and the helper's Python environment as python/requirements.txt
# pins it (spaCy, wordfreq, the small Dutch model, alletaal-lint at a fixed commit). It makes no
# network call when it runs. Debian 13 (trixie) because its Python is 3.13, which spaCy 3.8 and
# alletaal-lint support; the base is pinned by digest so a rebuild gets the same image.
FROM node:24-trixie-slim@sha256:af02d57b57719b9657a45199a79264a9437940cd55b3c7b3fc99615654f124a0

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-venv git ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /leesbaar
COPY python/requirements.txt python/requirements.txt
RUN python3 -m venv .venv \
  && .venv/bin/pip install --no-cache-dir -r python/requirements.txt \
  && .venv/bin/pip install --no-cache-dir --no-deps \
    "git+https://github.com/Amsterdam/alletaal-lint@1d934f37a949eff2bebf10d5fd4cb9e0b3da3445" \
  && apt-get purge -y git && apt-get autoremove -y

COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --prod --frozen-lockfile
COPY bin bin
COPY src src
COPY python python

WORKDIR /work
ENTRYPOINT ["node", "/leesbaar/bin/leesbaar.js"]
