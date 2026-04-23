from __future__ import annotations

import csv
import json
from pathlib import Path

import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
IFCT_ROOT = ROOT / ".ifct-tools" / "node_modules" / "@ifct2017"
COMPOSITIONS_CSV = IFCT_ROOT / "compositions" / "index.csv"
COLUMNS_CSV = IFCT_ROOT / "columns" / "index.csv"
REPRESENTATIONS_CSV = IFCT_ROOT / "representations" / "index.csv"
PACKAGE_JSON = IFCT_ROOT / "compositions" / "package.json"
OUTPUT_DIR = ROOT / "data" / "exports" / "ifct"

TEXT_EXPORT_COLUMNS = {
    "code",
    "food_name",
    "scientific_name",
    "local_names",
    "food_group",
    "region_count",
    "diet_tags",
}

BASE_COLUMN_RENAMES = {
    "code": "code",
    "name": "food_name",
    "scie": "scientific_name",
    "lang": "local_names",
    "grup": "food_group",
    "regn": "region_count",
    "tags": "diet_tags",
}


def parse_raw_header(raw_header: str) -> tuple[str, str]:
    if ";" not in raw_header:
        return raw_header.strip(), raw_header.strip()
    label, code = raw_header.rsplit(";", 1)
    return label.strip().strip('"'), code.strip().strip('"')


def load_package_version() -> str:
    package = json.loads(PACKAGE_JSON.read_text(encoding="utf-8"))
    return str(package["version"])


def build_dictionary(raw_headers: list[str]) -> tuple[list[str], pd.DataFrame]:
    columns_df = pd.read_csv(COLUMNS_CSV, encoding="utf-8")
    reps_df = pd.read_csv(REPRESENTATIONS_CSV, encoding="utf-8")

    display_name_by_code = dict(zip(columns_df["code"], columns_df["name"]))
    rep_by_code = reps_df.set_index("code").to_dict(orient="index")

    export_headers: list[str] = []
    dictionary_rows: list[dict[str, object]] = []

    for index, raw_header in enumerate(raw_headers, start=1):
        raw_label, source_code = parse_raw_header(raw_header)
        is_variability = source_code.endswith("_e")
        base_code = source_code[:-2] if is_variability else source_code

        export_column = BASE_COLUMN_RENAMES.get(source_code)
        if export_column is None:
            export_column = f"{base_code}_sd" if is_variability else base_code

        rep = rep_by_code.get(base_code, {})
        display_name = display_name_by_code.get(base_code, raw_label)

        dictionary_rows.append(
            {
                "column_order": index,
                "export_column": export_column,
                "source_code": source_code,
                "base_code": base_code,
                "display_name": display_name,
                "raw_header": raw_header,
                "unit": rep.get("unit", ""),
                "representation_type": rep.get("type", ""),
                "representation_factor": rep.get("factor", ""),
                "is_variability_column": is_variability,
                "notes": (
                    "Inferred standard deviation column from IFCT package *_e fields."
                    if is_variability
                    else ""
                ),
            }
        )
        export_headers.append(export_column)

    dictionary_df = pd.DataFrame(dictionary_rows)
    return export_headers, dictionary_df


def main() -> None:
    if not COMPOSITIONS_CSV.exists():
        raise FileNotFoundError(
            f"Missing IFCT compositions CSV at {COMPOSITIONS_CSV}. "
            "Install the export toolchain in .ifct-tools first."
        )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    with COMPOSITIONS_CSV.open("r", encoding="utf-8", newline="") as handle:
        raw_headers = next(csv.reader(handle))

    export_headers, dictionary_df = build_dictionary(raw_headers)

    foods_df = pd.read_csv(COMPOSITIONS_CSV, encoding="utf-8")
    foods_df.columns = export_headers
    foods_df = foods_df.sort_values("code").reset_index(drop=True)

    for column in foods_df.columns:
        if column in TEXT_EXPORT_COLUMNS:
            continue
        foods_df[column] = pd.to_numeric(foods_df[column], errors="coerce")

    package_version = load_package_version()
    provenance_df = pd.DataFrame(
        [
            {"key": "dataset_name", "value": "IFCT latest exported dataset"},
            {"key": "package_name", "value": "@ifct2017/compositions"},
            {"key": "package_version", "value": package_version},
            {"key": "source_pdf", "value": "data/sources/ifct/IFCT_BOOK.pdf"},
            {
                "key": "source_csv",
                "value": str(COMPOSITIONS_CSV.relative_to(ROOT)),
            },
            {"key": "row_count", "value": str(len(foods_df))},
            {"key": "column_count", "value": str(len(foods_df.columns))},
            {
                "key": "export_note",
                "value": "Latest IFCT-derived package export. Includes variability columns as *_sd.",
            },
        ]
    )

    foods_csv_path = OUTPUT_DIR / "ifct_latest_foods.csv"
    columns_csv_path = OUTPUT_DIR / "ifct_latest_columns.csv"
    workbook_path = OUTPUT_DIR / "ifct_latest.xlsx"
    readme_path = OUTPUT_DIR / "README.md"

    foods_df.to_csv(foods_csv_path, index=False, encoding="utf-8-sig")
    dictionary_df.to_csv(columns_csv_path, index=False, encoding="utf-8-sig")

    with pd.ExcelWriter(workbook_path, engine="openpyxl") as writer:
        foods_df.to_excel(writer, sheet_name="foods", index=False)
        dictionary_df.to_excel(writer, sheet_name="columns", index=False)
        provenance_df.to_excel(writer, sheet_name="provenance", index=False)

    readme_path.write_text(
        "\n".join(
            [
                "Latest IFCT-derived export for app import.",
                "",
                f"- Package: `@ifct2017/compositions@{package_version}`",
                f"- Source PDF: `data/sources/ifct/IFCT_BOOK.pdf`",
                f"- Food rows: `{len(foods_df)}`",
                f"- Export columns: `{len(foods_df.columns)}`",
                "",
                "Files:",
                "- `ifct_latest_foods.csv`",
                "- `ifct_latest_columns.csv`",
                "- `ifct_latest.xlsx`",
                "",
                "Notes:",
                "- Metadata columns were normalized to `food_name`, `scientific_name`, `local_names`, `food_group`, `region_count`, and `diet_tags`.",
                "- Nutrient columns keep stable machine-friendly codes from the IFCT package.",
                "- `*_sd` columns are inferred from the package `*_e` fields, matching the book's `value+/-spread` presentation.",
            ]
        )
        + "\n",
        encoding="utf-8",
    )

    print(f"Wrote {foods_csv_path}")
    print(f"Wrote {columns_csv_path}")
    print(f"Wrote {workbook_path}")
    print(f"Rows: {len(foods_df)}")
    print(f"Columns: {len(foods_df.columns)}")


if __name__ == "__main__":
    main()
