# =============================================================================
# Stage 1: Build Rust Backend
# =============================================================================
FROM rust:1-slim-bookworm AS rust-builder

WORKDIR /build/backend
COPY backend/Cargo.toml backend/Cargo.lock ./

# Pre-build dependencies so source edits don't recompile all crates
RUN mkdir src && echo 'fn main() {}' > src/main.rs \
    && cargo build --release \
    && rm -rf src

# Copy real source and build release binary
COPY backend/src ./src
RUN touch src/main.rs && cargo build --release

# =============================================================================
# Stage 2: Runtime (Rust BE + Python Toolkit + Nginx FE)
# =============================================================================
FROM debian:bookworm-slim AS runtime

ENV DEBIAN_FRONTEND=noninteractive \
    TOOLKIT_ROOT=/app \
    PYTHONUNBUFFERED=1

# Install Python, Nginx, WeasyPrint system libraries, and Unicode fonts
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    nginx \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libgdk-pixbuf-2.0-0 \
    libffi8 \
    shared-mime-info \
    fonts-noto-core \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Set up Python virtual environment for toolkit scripts
COPY requirements.txt ./
RUN python3 -m venv /app/.venv \
    && /app/.venv/bin/pip install --no-cache-dir --upgrade pip \
    && /app/.venv/bin/pip install --no-cache-dir -r requirements.txt

# Copy Python toolkit and UI assets
COPY toolkit ./toolkit
COPY ui ./ui

# Copy compiled Rust backend binary
COPY --from=rust-builder /build/backend/target/release/bytebox-backend /usr/local/bin/bytebox-backend

# Configure Nginx FE template & dual-process entrypoint
RUN rm -f /etc/nginx/sites-enabled/default /etc/nginx/conf.d/default.conf
COPY docker/nginx.conf /app/nginx.conf.template
COPY docker/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh \
    && mkdir -p /app/input /app/output

EXPOSE 3000

ENTRYPOINT ["/app/entrypoint.sh"]
