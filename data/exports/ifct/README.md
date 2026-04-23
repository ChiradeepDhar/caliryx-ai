Latest IFCT-derived export for app import.

- Package: `@ifct2017/compositions@2.0.9`
- Source PDF: `data/sources/ifct/IFCT_BOOK.pdf`
- Food rows: `542`
- Export columns: `421`

Files:
- `ifct_latest_foods.csv`
- `ifct_latest_columns.csv`
- `ifct_latest.xlsx`

Notes:
- Metadata columns were normalized to `food_name`, `scientific_name`, `local_names`, `food_group`, `region_count`, and `diet_tags`.
- Nutrient columns keep stable machine-friendly codes from the IFCT package.
- `*_sd` columns are inferred from the package `*_e` fields, matching the book's `value+/-spread` presentation.
