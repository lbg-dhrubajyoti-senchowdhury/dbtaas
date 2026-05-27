"""
BigQuery → DuckDB SQL transpiler.

Rewrites BigQuery-specific syntax to DuckDB-compatible equivalents so
compiled SQL (with Jinja already rendered) can be executed locally.
"""

import re


class BQToDuckDBTranspiler:
    """
    Translates BigQuery SQL patterns to DuckDB equivalents.

    Applied AFTER Jinja compilation so the input is plain SQL.
    """

    def translate(self, sql: str) -> str:
        """Run all translation passes on the compiled BigQuery SQL."""
        sql = self._strip_config_block(sql)
        sql = self._backtick_refs(sql)
        sql = self._regexp_contains(sql)
        sql = self._regexp_extract(sql)
        sql = self._regexp_replace(sql)
        sql = self._raw_string_literals(sql)
        sql = self._starts_with(sql)
        sql = self._date_diff(sql)
        sql = self._date_trunc(sql)
        sql = self._format_date(sql)
        sql = self._parse_date(sql)
        sql = self._safe_parse_date(sql)
        sql = self._to_hex_sha256(sql)
        sql = self._current_date_parens(sql)
        sql = self._current_timestamp_parens(sql)
        sql = self._safe_prefix(sql)
        sql = self._array_agg(sql)
        sql = self._nullif_empty(sql)
        sql = self._generate_date_array(sql)
        return sql.strip()

    # ──────────────────────────────────────────
    # Translation rules
    # ──────────────────────────────────────────

    def _strip_config_block(self, sql: str) -> str:
        """Remove dbt {{ config(...) }} output artifacts."""
        return re.sub(r'\{\{[^}]*config[^}]*\}\}', '', sql).strip()

    def _backtick_refs(self, sql: str) -> str:
        """
        Convert BigQuery backtick table references to DuckDB double-quote names.
        `project.dataset.table` → dataset__table (DuckDB in-memory alias)
        """
        def replace_backtick(m):
            full = m.group(1)
            parts = full.split('.')
            # Use last two parts as schema.table (DuckDB doesn't have project concept)
            if len(parts) >= 3:
                return f'"{parts[-2]}__{parts[-1]}"'
            elif len(parts) == 2:
                return f'"{parts[-2]}__{parts[-1]}"'
            return f'"{parts[-1]}"'

        return re.sub(r'`([^`]+)`', replace_backtick, sql)

    def _regexp_contains(self, sql: str) -> str:
        """REGEXP_CONTAINS(col, r'pat') → regexp_matches(col, 'pat')"""
        return re.sub(
            r'REGEXP_CONTAINS\s*\(',
            'regexp_matches(',
            sql,
            flags=re.IGNORECASE,
        )

    def _regexp_extract(self, sql: str) -> str:
        """REGEXP_EXTRACT(col, r'pat') → regexp_extract(col, 'pat')"""
        return re.sub(
            r'REGEXP_EXTRACT\s*\(',
            'regexp_extract(',
            sql,
            flags=re.IGNORECASE,
        )

    def _regexp_replace(self, sql: str) -> str:
        """REGEXP_REPLACE(col, r'pat', repl) → regexp_replace(col, 'pat', repl)"""
        return re.sub(
            r'REGEXP_REPLACE\s*\(',
            'regexp_replace(',
            sql,
            flags=re.IGNORECASE,
        )

    def _raw_string_literals(self, sql: str) -> str:
        """Remove BigQuery raw string prefix: r'pattern' → 'pattern'"""
        return re.sub(r"\br'", "'", sql)

    def _starts_with(self, sql: str) -> str:
        """STARTS_WITH(str, prefix) → starts_with(str, prefix) — same name, lowercase"""
        return re.sub(r'STARTS_WITH\s*\(', 'starts_with(', sql, flags=re.IGNORECASE)

    def _date_diff(self, sql: str) -> str:
        """
        DATE_DIFF(date1, date2, YEAR) → date_diff('year', date2, date1)
        DATE_DIFF(date1, date2, DAY)  → date_diff('day', date2, date1)
        """
        def _replace(m):
            d1, d2, unit = m.group(1).strip(), m.group(2).strip(), m.group(3).strip().lower()
            return f"date_diff('{unit}', {d2}, {d1})"

        return re.sub(
            r'DATE_DIFF\s*\(\s*([^,]+?)\s*,\s*([^,]+?)\s*,\s*(\w+)\s*\)',
            _replace,
            sql,
            flags=re.IGNORECASE,
        )

    def _date_trunc(self, sql: str) -> str:
        """DATE_TRUNC(date, MONTH) → date_trunc('month', date)"""
        def _replace(m):
            date, unit = m.group(1).strip(), m.group(2).strip().lower()
            return f"date_trunc('{unit}', {date})"

        return re.sub(
            r'DATE_TRUNC\s*\(\s*([^,]+?)\s*,\s*(\w+)\s*\)',
            _replace,
            sql,
            flags=re.IGNORECASE,
        )

    def _format_date(self, sql: str) -> str:
        """FORMAT_DATE('%Y-%m-%d', date) → strftime(date, '%Y-%m-%d')"""
        def _replace(m):
            fmt, date = m.group(1).strip(), m.group(2).strip()
            return f"strftime({date}, {fmt})"

        return re.sub(
            r'FORMAT_DATE\s*\(\s*(\'[^\']+\')\s*,\s*([^)]+?)\s*\)',
            _replace,
            sql,
            flags=re.IGNORECASE,
        )

    def _parse_date(self, sql: str) -> str:
        """PARSE_DATE('%Y%m%d', col) → strptime(col, '%Y%m%d')::DATE"""
        def _replace(m):
            fmt, col = m.group(1).strip(), m.group(2).strip()
            return f"strptime({col}, {fmt})::DATE"

        return re.sub(
            r'PARSE_DATE\s*\(\s*(\'[^\']+\')\s*,\s*([^)]+?)\s*\)',
            _replace,
            sql,
            flags=re.IGNORECASE,
        )

    def _safe_parse_date(self, sql: str) -> str:
        """SAFE.PARSE_DATE('%Y%m%d', col) → TRY_STRPTIME(col, '%Y%m%d')::DATE"""
        def _replace(m):
            fmt, col = m.group(1).strip(), m.group(2).strip()
            return f"TRY_STRPTIME({col}, {fmt})::DATE"

        return re.sub(
            r'SAFE\s*\.\s*PARSE_DATE\s*\(\s*(\'[^\']+\')\s*,\s*([^)]+?)\s*\)',
            _replace,
            sql,
            flags=re.IGNORECASE,
        )

    def _to_hex_sha256(self, sql: str) -> str:
        """TO_HEX(SHA256(col)) → md5(col) — approximate, DuckDB has no SHA256"""
        sql = re.sub(r'TO_HEX\s*\(\s*SHA256\s*\(', 'md5(', sql, flags=re.IGNORECASE)
        # Remove extra closing paren from the nested call
        sql = re.sub(r'md5\(([^)]+)\)\)', r'md5(\1)', sql)
        return sql

    def _current_date_parens(self, sql: str) -> str:
        """CURRENT_DATE() → CURRENT_DATE (DuckDB accepts both but normalise)"""
        return re.sub(r'CURRENT_DATE\s*\(\s*\)', 'CURRENT_DATE', sql, flags=re.IGNORECASE)

    def _current_timestamp_parens(self, sql: str) -> str:
        """CURRENT_TIMESTAMP() → CURRENT_TIMESTAMP"""
        return re.sub(r'CURRENT_TIMESTAMP\s*\(\s*\)', 'CURRENT_TIMESTAMP', sql, flags=re.IGNORECASE)

    def _safe_prefix(self, sql: str) -> str:
        """Remove BigQuery SAFE. prefix — DuckDB uses TRY_ prefix (handled separately)"""
        return re.sub(r'\bSAFE\s*\.\s*(?!PARSE_DATE)', '', sql, flags=re.IGNORECASE)

    def _array_agg(self, sql: str) -> str:
        """ARRAY_AGG — compatible in DuckDB, no change needed."""
        return sql

    def _nullif_empty(self, sql: str) -> str:
        """NULLIF(x, '') — same in DuckDB, no change needed."""
        return sql

    def _generate_date_array(self, sql: str) -> str:
        """
        GENERATE_DATE_ARRAY(start, end, INTERVAL 1 DAY) →
        generate_series(start::DATE, end::DATE, INTERVAL '1 day')
        """
        def _replace(m):
            start, end = m.group(1).strip(), m.group(2).strip()
            return f"generate_series({start}::DATE, {end}::DATE, INTERVAL '1 day')"

        return re.sub(
            r'GENERATE_DATE_ARRAY\s*\(\s*([^,]+?)\s*,\s*([^,)]+?)\s*(?:,\s*INTERVAL\s+\d+\s+\w+\s*)?\)',
            _replace,
            sql,
            flags=re.IGNORECASE,
        )
