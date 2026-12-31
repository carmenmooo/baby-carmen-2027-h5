FROM node:22-slim

# Install Python3 + Pillow for fast 0.3s photo hair-color extraction & 3D hair tinting
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pil tar \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
COPY server.mjs ./
COPY public ./public
COPY scripts/analyze_and_tint.py ./scripts/analyze_and_tint.py
COPY scripts/process_space_sprite.py ./scripts/process_space_sprite.py

ENV NODE_ENV=production
ENV PORT=3207
ENV DATA_DIR=/app/data

RUN mkdir -p /app/data

EXPOSE 3207

CMD ["node", "server.mjs"]
