import csv
import os
import re
import sqlite3
import threading
from pathlib import Path

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

PROJECT_ROOT = Path(app.root_path)
CATALOG_CSV = PROJECT_ROOT / 'static' / 'data' / 'indian_medicine_catalog.csv'
CATALOG_DB = PROJECT_ROOT / 'instance' / 'medicine_catalog.sqlite3'
_catalog_lock = threading.Lock()


@app.route('/')
def index():
    return render_template('index.html')


def _catalog_is_indexed():
    if not CATALOG_DB.exists():
        return False
    try:
        with sqlite3.connect(CATALOG_DB) as connection:
            return connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='medicine_search'"
            ).fetchone() is not None
    except sqlite3.Error:
        return False


def _build_catalog_index():
    if not CATALOG_CSV.is_file():
        raise FileNotFoundError(f'Medicine catalogue CSV not found: {CATALOG_CSV}')

    CATALOG_DB.parent.mkdir(parents=True, exist_ok=True)
    temporary_db = CATALOG_DB.with_suffix('.building.sqlite3')
    if temporary_db.exists():
        temporary_db.unlink()

    connection = sqlite3.connect(temporary_db)
    try:
        connection.execute('PRAGMA journal_mode=OFF')
        connection.execute('PRAGMA synchronous=OFF')
        connection.execute('CREATE TABLE medicines (id INTEGER PRIMARY KEY, name TEXT NOT NULL, manufacturer TEXT, medicine_type TEXT, pack_size TEXT, composition TEXT, is_discontinued INTEGER NOT NULL)')
        connection.execute("CREATE VIRTUAL TABLE medicine_search USING fts5(name, manufacturer, composition, tokenize='unicode61 remove_diacritics 2')")

        medicine_rows = []
        search_rows = []
        with CATALOG_CSV.open('r', encoding='utf-8-sig', newline='') as source:
            reader = csv.DictReader(source)
            for row_number, record in enumerate(reader, start=1):
                try:
                    medicine_id = int(record.get('id') or row_number)
                except (TypeError, ValueError):
                    medicine_id = row_number
                name = (record.get('name') or '').strip()
                if not name:
                    continue
                manufacturer = (record.get('manufacturer_name') or '').strip()
                medicine_type = (record.get('type') or '').strip()
                pack_size = (record.get('pack_size_label') or '').strip()
                composition = ' '.join((record.get(field) or '').strip() for field in (
                    'short_composition1', 'short_composition2', 'salt_composition'
                )).strip()
                discontinued = (record.get('Is_discontinued') or '').strip().lower() in {'true', '1', 'yes'}
                medicine_rows.append((medicine_id, name, manufacturer, medicine_type, pack_size, composition, int(discontinued)))
                search_rows.append((medicine_id, name, manufacturer, composition))

                if len(medicine_rows) >= 1500:
                    connection.executemany('INSERT OR REPLACE INTO medicines VALUES (?, ?, ?, ?, ?, ?, ?)', medicine_rows)
                    connection.executemany('INSERT INTO medicine_search(rowid, name, manufacturer, composition) VALUES (?, ?, ?, ?)', search_rows)
                    connection.commit()
                    medicine_rows.clear()
                    search_rows.clear()

        if medicine_rows:
            connection.executemany('INSERT OR REPLACE INTO medicines VALUES (?, ?, ?, ?, ?, ?, ?)', medicine_rows)
            connection.executemany('INSERT INTO medicine_search(rowid, name, manufacturer, composition) VALUES (?, ?, ?, ?)', search_rows)
        connection.commit()
    finally:
        connection.close()

    os.replace(temporary_db, CATALOG_DB)


def _ensure_catalog_index():
    if _catalog_is_indexed():
        return
    with _catalog_lock:
        if not _catalog_is_indexed():
            _build_catalog_index()


@app.route('/api/medicines')
def search_medicines():
    query = request.args.get('q', '').strip()
    ingredient = request.args.get('ingredient', '').strip()
    search_text = ingredient or query
    tokens = re.findall(r'[\w-]+', search_text, flags=re.UNICODE)
    if not tokens:
        return jsonify({'error': 'Enter a medicine, ingredient, or manufacturer to search.'}), 400

    limit = min(max(request.args.get('limit', default=12, type=int) or 12, 1), 24)
    offset = max(request.args.get('offset', default=0, type=int) or 0, 0)
    include_discontinued = request.args.get('include_discontinued') == '1'
    match_expression = ' AND '.join(f'"{token}"*' for token in tokens)
    query_column = 'composition' if ingredient else None
    if query_column:
        match_expression = f'{query_column}:({match_expression})'

    try:
        _ensure_catalog_index()
        with sqlite3.connect(CATALOG_DB) as connection:
            connection.row_factory = sqlite3.Row
            discontinued_clause = '' if include_discontinued else 'AND medicines.is_discontinued = 0'
            count = connection.execute(
                f'SELECT COUNT(*) FROM medicine_search JOIN medicines ON medicines.id = medicine_search.rowid WHERE medicine_search MATCH ? {discontinued_clause}',
                (match_expression,),
            ).fetchone()[0]
            rows = connection.execute(
                f'''SELECT medicines.id, medicines.name, medicines.manufacturer, medicines.medicine_type,
                           medicines.pack_size, medicines.composition, medicines.is_discontinued
                    FROM medicine_search JOIN medicines ON medicines.id = medicine_search.rowid
                    WHERE medicine_search MATCH ? {discontinued_clause}
                    ORDER BY bm25(medicine_search), medicines.name
                    LIMIT ? OFFSET ?''',
                (match_expression, limit, offset),
            ).fetchall()
        return jsonify({
            'total': count,
            'limit': limit,
            'offset': offset,
            'results': [dict(row) for row in rows],
        })
    except (OSError, sqlite3.Error, csv.Error) as error:
        app.logger.exception('Medicine catalogue search failed')
        return jsonify({'error': 'The medicine catalogue is unavailable. Check the local dataset file and try again.'}), 503


if __name__ == '__main__':
    app.run(debug=True)
