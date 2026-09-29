FROM python:3.14-slim

WORKDIR /app

COPY pyproject.toml .
COPY src/ src/

# libmagic needed for python-magic (file content-type validation)
RUN apt-get update && apt-get install -y --no-install-recommends libmagic1 && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir . python-multipart python-dateutil psycopg2-binary

COPY alembic/ alembic/
COPY alembic.ini .
COPY scripts/ scripts/
COPY entrypoint.sh .
RUN chmod +x entrypoint.sh && sed -i 's/\r$//' entrypoint.sh

ENV PYTHONPATH=src
ENV PYTHONUNBUFFERED=1

EXPOSE 8000

ENTRYPOINT ["./entrypoint.sh"]
